import "server-only"
import { cache } from "react"
import { cookies } from "next/headers"
import { and, asc, desc, eq, gte, isNotNull, lte, sql } from "drizzle-orm"
import { db, schema as s } from "@/db"
import type { Account, Category, Consumable, Goal, RecurringRule, Transaction } from "@/db/schema"
import { ensureGoalsTable } from "@/db/ensure"
import { requireSession } from "./session"
import { shared } from "./shared-cache"
import { buildDemoData } from "./demo-data"
import { addDays, addMonths, daysBetween, maxDay, monthEnd, monthKey, monthStart, todayIST, type Day } from "./dates"
import { occurrenceKey, pendingOccurrences, type Occurrence } from "./recurrence"
import { consumableStatus, projectedRestocks } from "./consumables"
import { buildForecast, type ForecastEvent } from "./forecast"
import { monthPace } from "./month-pace"
import { pendingUntil } from "./outlook"
import { USUAL_COOKIE, USUAL_LOOKBACK_DAYS, usualDailySpend, usualEvents } from "./usual"

export type AccountWithBalance = Account & { balance: number }

/* ───────────────────────── base reads ───────────────────────── */

/**
 * The demo account's sample data (built in memory, never read from or written to
 * the database), or null for your own account. Also checks the session.
 */
const getDemo = cache(async () => ((await requireSession()) === "demo" ? buildDemoData(todayIST()) : null))

/** Whether this session is the demo account. */
export const getIsDemo = cache(async (): Promise<boolean> => (await requireSession()) === "demo")

const byDateDesc = (a: Transaction, b: Transaction) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id)

/* ── One database round trip per page ──
 * Every page needs roughly the same base data. It's loaded in a single batched
 * request (Neon runs the queries together), shared across Next's render passes
 * and background prefetches for a few seconds (see shared-cache.ts), and every
 * read below is worked out from it in memory.
 */

type Snapshot = {
  accounts: Account[]
  flows: Map<number, number>
  categories: Category[]
  rules: RecurringRule[]
  paidByRule: Map<number, number>
  done: Set<string>
  consumables: Consumable[]
  planned: Transaction[]
  /** Posted entries dated on or after `postedFrom`, newest first. */
  posted: Transaction[]
  postedFrom: Day
  goals: Goal[]
}

/** How far back the snapshot keeps posted entries: enough for Home, this and last month, and usual spending. */
function snapshotFrom(today: Day): Day {
  const a = addMonths(monthStart(today), -1)
  const b = addDays(today, -USUAL_LOOKBACK_DAYS)
  return a < b ? a : b
}

function snapshotQueries(postedFrom: Day) {
  return [
    db.select().from(s.accounts).orderBy(asc(s.accounts.sortOrder), asc(s.accounts.id)),
    db.execute<{ account_id: number; delta: string }>(sql`
      select account_id, sum(delta)::bigint as delta from (
        select account_id,
          case type when 'income' then amount when 'expense' then -amount else -amount end as delta
        from transactions where status = 'posted'
        union all
        select to_account_id as account_id, amount as delta
        from transactions where status = 'posted' and type = 'transfer' and to_account_id is not null
      ) f group by account_id
    `),
    db.select().from(s.categories).orderBy(asc(s.categories.kind), asc(s.categories.sortOrder), asc(s.categories.id)),
    db.select().from(s.recurringRules).orderBy(asc(s.recurringRules.name)),
    db
      .select({ ruleId: s.transactions.recurringRuleId, date: s.transactions.occurrenceDate, status: s.transactions.status })
      .from(s.transactions)
      .where(isNotNull(s.transactions.recurringRuleId)),
    db.select({ ruleId: s.recurringSkips.ruleId, date: s.recurringSkips.occurrenceDate }).from(s.recurringSkips),
    db.select().from(s.consumables).orderBy(asc(s.consumables.name)),
    db.select().from(s.transactions).where(eq(s.transactions.status, "planned")).orderBy(asc(s.transactions.date)),
    db
      .select()
      .from(s.transactions)
      .where(and(eq(s.transactions.status, "posted"), gte(s.transactions.date, postedFrom)))
      .orderBy(desc(s.transactions.date), desc(s.transactions.id)),
    db.select().from(s.goals).orderBy(asc(s.goals.done), asc(s.goals.targetDate), asc(s.goals.id)),
  ] as const
}

type SnapshotRows = [
  Account[],
  { rows: { account_id: number; delta: string }[] },
  Category[],
  RecurringRule[],
  { ruleId: number | null; date: Day | null; status: "posted" | "planned" }[],
  { ruleId: number; date: Day }[],
  Consumable[],
  Transaction[],
  Transaction[],
  Goal[],
]

async function runSnapshot(postedFrom: Day): Promise<SnapshotRows> {
  const queries = snapshotQueries(postedFrom)
  // Neon over HTTP: one request for everything. The local pglite database has no batch, and needs none.
  if (process.env.DATABASE_URL?.startsWith("pglite:")) return (await Promise.all(queries)) as unknown as SnapshotRows
  return (await db.batch(queries)) as unknown as SnapshotRows
}

const getSnapshot = cache(async (): Promise<Snapshot> => {
  const today = todayIST()
  const postedFrom = snapshotFrom(today)
  return shared(`owner:snapshot:${postedFrom}`, async () => {
    let rows: SnapshotRows
    try {
      rows = await runSnapshot(postedFrom)
    } catch (err) {
      // The goals table appears on first use (no migration needed): create it and try once more.
      if (!isMissingTable(err)) throw err
      await ensureGoalsTable()
      rows = await runSnapshot(postedFrom)
    }
    const [accounts, flows, categories, rules, ruleTxns, skips, consumables, planned, posted, goals] = rows
    const paidByRule = new Map<number, number>()
    const done = new Set<string>()
    for (const r of ruleTxns) {
      if (!r.ruleId) continue
      if (r.status === "posted") paidByRule.set(r.ruleId, (paidByRule.get(r.ruleId) ?? 0) + 1)
      if (r.date) done.add(occurrenceKey(r.ruleId, r.date))
    }
    for (const k of skips) done.add(occurrenceKey(k.ruleId, k.date))
    return {
      accounts,
      flows: new Map(flows.rows.map((r) => [Number(r.account_id), Number(r.delta)])),
      categories,
      rules,
      paidByRule,
      done,
      consumables,
      planned,
      posted,
      postedFrom,
      goals,
    }
  })
})

function isMissingTable(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string }; message?: string }
  return e?.code === "42P01" || e?.cause?.code === "42P01" || /relation "goals" does not exist/.test(String(e?.message ?? e?.cause))
}

export const getAccounts = cache(async (): Promise<AccountWithBalance[]> => {
  const demo = await getDemo()
  if (demo) {
    const delta = new Map<number, number>()
    const bump = (id: number, n: number) => delta.set(id, (delta.get(id) ?? 0) + n)
    for (const t of demo.transactions) {
      if (t.status !== "posted") continue
      bump(t.accountId, t.type === "income" ? t.amount : -t.amount)
      if (t.type === "transfer" && t.toAccountId != null) bump(t.toAccountId, t.amount)
    }
    return demo.accounts.map((a) => ({ ...a, balance: a.openingBalance + (delta.get(a.id) ?? 0) }))
  }
  const snap = await getSnapshot()
  return snap.accounts.map((a) => ({ ...a, balance: a.openingBalance + (snap.flows.get(a.id) ?? 0) }))
})

export const getCategories = cache(async (): Promise<Category[]> => {
  const demo = await getDemo()
  if (demo) return demo.categories
  return (await getSnapshot()).categories
})

export const getRules = cache(async (): Promise<(RecurringRule & { paidInApp: number })[]> => {
  const demo = await getDemo()
  if (demo) {
    return [...demo.rules]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((r) => ({ ...r, paidInApp: demo.transactions.filter((t) => t.recurringRuleId === r.id && t.status === "posted").length }))
  }
  const snap = await getSnapshot()
  return snap.rules.map((r) => ({ ...r, paidInApp: snap.paidByRule.get(r.id) ?? 0 }))
})

export const getConsumables = cache(async (): Promise<Consumable[]> => {
  const demo = await getDemo()
  if (demo) return demo.consumables
  return (await getSnapshot()).consumables
})

/** Keys of recurring occurrences that are already recorded or skipped. */
const getDoneOccurrences = cache(async (): Promise<Set<string>> => {
  const demo = await getDemo()
  if (demo) {
    const set = new Set<string>()
    for (const t of demo.transactions) if (t.recurringRuleId && t.occurrenceDate) set.add(occurrenceKey(t.recurringRuleId, t.occurrenceDate))
    for (const k of demo.skips) set.add(occurrenceKey(k.ruleId, k.occurrenceDate))
    return set
  }
  return (await getSnapshot()).done
})

export const getPlanned = cache(async (): Promise<Transaction[]> => {
  const demo = await getDemo()
  if (demo) return demo.transactions.filter((t) => t.status === "planned").sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  return (await getSnapshot()).planned
})

/** Posted transactions between two days (inclusive), newest first. */
export const getPostedBetween = cache(async (from: Day, to: Day): Promise<Transaction[]> => {
  const demo = await getDemo()
  if (demo) return demo.transactions.filter((t) => t.status === "posted" && t.date >= from && t.date <= to).sort(byDateDesc)
  const snap = await getSnapshot()
  if (from >= snap.postedFrom) return snap.posted.filter((t) => t.date >= from && t.date <= to)
  // Further back than the snapshot holds (older months, a year of insights): its own query, shared the same way.
  return shared(`owner:posted:${from}:${to}`, () =>
    db
      .select()
      .from(s.transactions)
      .where(and(eq(s.transactions.status, "posted"), gte(s.transactions.date, from), lte(s.transactions.date, to)))
      .orderBy(desc(s.transactions.date), desc(s.transactions.id))
  )
})

/** Savings goals, open ones first, soonest first. */
export const getGoals = cache(async (): Promise<Goal[]> => {
  const demo = await getDemo()
  if (demo) return demo.goals
  return (await getSnapshot()).goals
})

export const getToday = cache(async (): Promise<Day> => {
  await requireSession()
  return todayIST()
})

/* ───────────────────────── what's coming ───────────────────────── */

export type UpcomingItem = {
  key: string
  source: "recurring" | "planned" | "restock"
  date: Day
  overdue: boolean
  name: string
  type: "expense" | "income" | "transfer"
  amount: number
  accountId: number
  toAccountId?: number | null
  categoryId: number | null
  refId: number
  occurrence?: Occurrence
  installment?: { n: number; total: number }
}

/** How far back to look for recurring items you haven't marked yet. */
const OVERDUE_LOOKBACK_DAYS = 45

export const getUpcoming = cache(async (horizonDays = 120): Promise<UpcomingItem[]> => {
  const [today, rules, done, planned, consumables] = await Promise.all([
    getToday(),
    getRules(),
    getDoneOccurrences(),
    getPlanned(),
    getConsumables(),
  ])
  const to = addDays(today, horizonDays)
  const items: UpcomingItem[] = []

  for (const rule of rules) {
    if (!rule.active) continue
    const from = maxDay(rule.startDate, addDays(today, -OVERDUE_LOOKBACK_DAYS))
    for (const occ of pendingOccurrences(rule, from, to, done)) {
      const installment =
        rule.totalInstallments != null
          ? { n: rule.installmentsPaidBefore + rule.paidInApp + 1 + countBefore(items, rule.id), total: rule.totalInstallments }
          : undefined
      items.push({
        key: `r:${rule.id}:${occ.date}`,
        source: "recurring",
        date: occ.date,
        overdue: occ.date < today,
        name: rule.name,
        type: rule.type,
        amount: rule.amount,
        accountId: rule.accountId,
        categoryId: rule.categoryId,
        refId: rule.id,
        occurrence: occ,
        installment,
      })
    }
  }

  for (const t of planned) {
    if (t.date > to) continue
    items.push({
      key: `p:${t.id}`,
      source: "planned",
      date: t.date,
      overdue: t.date < today,
      name: t.note || (t.type === "income" ? "Expected income" : "Planned expense"),
      type: t.type,
      amount: t.amount,
      accountId: t.accountId,
      toAccountId: t.toAccountId,
      categoryId: t.categoryId,
      refId: t.id,
    })
  }

  for (const c of consumables) {
    if (!c.active) continue
    for (const r of projectedRestocks(c, today, to)) {
      items.push({
        key: `c:${c.id}:${r.date}`,
        source: "restock",
        date: r.date,
        overdue: false,
        name: `Restock ${c.name}`,
        type: "expense",
        amount: r.amount,
        accountId: c.accountId,
        categoryId: c.categoryId,
        refId: c.id,
      })
    }
  }

  return items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.name.localeCompare(b.name)))
})

function countBefore(items: UpcomingItem[], ruleId: number) {
  return items.filter((i) => i.source === "recurring" && i.refId === ruleId).length
}

/** Signed effect of an item on the main balance. */
function mainEffect(item: Pick<UpcomingItem, "type" | "amount" | "accountId" | "toAccountId">, inMain: Set<number>): number {
  if (item.type === "income") return inMain.has(item.accountId) ? item.amount : 0
  if (item.type === "expense") return inMain.has(item.accountId) ? -item.amount : 0
  const fromIn = inMain.has(item.accountId)
  const toIn = item.toAccountId != null && inMain.has(item.toAccountId)
  return fromIn === toIn ? 0 : fromIn ? -item.amount : item.amount
}

export const getMainBalance = cache(async () => {
  const accounts = await getAccounts()
  return accounts.filter((a) => a.includeInMain && !a.archived).reduce((sum, a) => sum + a.balance, 0)
})

const getMainAccountIds = cache(async () => {
  const accounts = await getAccounts()
  return new Set(accounts.filter((a) => a.includeInMain && !a.archived).map((a) => a.id))
})

/**
 * Expected events as signed effects on the main balance, up to `horizonDays` ahead:
 * bills, salary, plans, restocks and open goals. Usual spending is separate (getUsual).
 */
const getMainEvents = cache(async (horizonDays: number): Promise<ForecastEvent[]> => {
  const [inMain, upcoming, goals] = await Promise.all([getMainAccountIds(), getUpcoming(Math.max(120, horizonDays)), getGoals()])
  const events: ForecastEvent[] = upcoming.map((i) => ({ date: i.date, amount: mainEffect(i, inMain), label: i.name, source: i.source, refId: i.refId }))
  for (const g of goals) {
    if (g.done || !inMain.has(g.accountId)) continue
    events.push({ date: g.targetDate, amount: -g.target, label: g.name, source: "goal", refId: g.id })
  }
  return events.filter((e) => e.amount !== 0)
})

/** Whether forecasts include your usual day-to-day spending (on unless switched off). */
export const getIncludeUsual = cache(async (): Promise<boolean> => (await cookies()).get(USUAL_COOKIE)?.value !== "0")

/** Your usual day-to-day spending, worked out from the last 90 days. */
export const getUsual = cache(async () => {
  const [today, inMain, include] = await Promise.all([getToday(), getMainAccountIds(), getIncludeUsual()])
  const to = addDays(today, -1)
  const from = addDays(today, -USUAL_LOOKBACK_DAYS)
  const spend = usualDailySpend(await getPostedBetween(from, to), from, to, inMain)
  return { ...spend, include }
})

export const getForecast = cache(async (horizonDays = 90) => {
  const [today, main, base, usual] = await Promise.all([getToday(), getMainBalance(), getMainEvents(120), getUsual()])
  const to = addDays(today, horizonDays)
  const events = usual.include ? [...base, ...usualEvents(usual.perDay, today, to)] : base
  return {
    today,
    main,
    usual,
    forecast: buildForecast(main, today, to, events),
    /** Balance once everything still pending this month (overdue included) has gone through. */
    pendingThisMonth: pendingUntil(main, today, monthEnd(today), events),
  }
})

/** Fewest days of history the This month card will estimate a pace from. */
const PACE_MIN_DAYS = 5

/** How this month is going: what it should leave you with, and your day-to-day pace. */
export const getMonthPace = cache(async () => {
  const [today, main, inMain, usual, { forecast }] = await Promise.all([getToday(), getMainBalance(), getMainAccountIds(), getUsual(), getForecast(90)])
  const monthTxns = await getPostedBetween(monthStart(today), monthEnd(today))
  // With under two weeks of history there's no "usual" yet; the card still
  // wants a yardstick, so it gets a rough one from the days there are.
  let basis: "usual" | "estimate" | "none" = usual.perDay > 0 ? "usual" : "none"
  let perDay = usual.perDay
  if (!perDay) {
    const to = addDays(today, -1)
    const from = addDays(today, -USUAL_LOOKBACK_DAYS)
    const rough = usualDailySpend(await getPostedBetween(from, to), from, to, inMain, PACE_MIN_DAYS)
    if (rough.perDay > 0) [perDay, basis] = [rough.perDay, "estimate"]
  }
  return {
    ...monthPace({ today, main, monthTxns, inMain, usualPerDay: perDay, projectedEnd: forecast.endOfMonth }),
    usualPerDay: perDay,
    usualIncluded: usual.include,
    basis,
    historyDays: usual.days,
  }
})

/**
 * The month-by-month view: this month plus the next `months - 1` whole months.
 * Returns the raw events so the page can redo the maths in the browser when you
 * try a purchase or switch usual spending on and off.
 */
export const getOutlook = cache(async (months = 6) => {
  const today = await getToday()
  const to = monthEnd(addMonths(monthStart(today), months - 1))
  const [main, events, usual] = await Promise.all([getMainBalance(), getMainEvents(daysBetween(today, to)), getUsual()])
  return { today, main, to, events: events.filter((e) => e.date <= to), usual }
})

/* ───────────────────────── month summary ───────────────────────── */

export const getMonthSummary = cache(async (month?: string) => {
  const today = await getToday()
  const m = month ?? monthKey(today)
  const from = `${m}-01`
  const to = addDays(addMonths(from, 1), -1)
  const prevFrom = addMonths(from, -1)
  const [cur, prev] = await Promise.all([getPostedBetween(from, to), getPostedBetween(prevFrom, addDays(from, -1))])
  const sum = (txns: Transaction[], type: "income" | "expense") => txns.filter((t) => t.type === type).reduce((a, t) => a + t.amount, 0)
  // Compare like with like: last month up to the same day-of-month.
  const dayOfMonth = Number(today.slice(8, 10))
  const prevToSameDay = prev.filter((t) => Number(t.date.slice(8, 10)) <= dayOfMonth)
  return {
    month: m,
    income: sum(cur, "income"),
    expense: sum(cur, "expense"),
    prevExpenseSameDay: sum(prevToSameDay, "expense"),
    prevExpense: sum(prev, "expense"),
    prevIncome: sum(prev, "income"),
    transactions: cur,
    isCurrent: m === monthKey(today),
  }
})

export const getConsumableCards = cache(async () => {
  const [today, list] = await Promise.all([getToday(), getConsumables()])
  return list.map((c) => ({ ...c, status: consumableStatus(c, today) }))
})

/** History window used by insights: the last `months` months up to today. */
export const getHistory = cache(async (months = 12) => {
  const today = await getToday()
  const from = addMonths(monthStart(today), -(months - 1))
  return { today, from, txns: await getPostedBetween(from, today) }
})
