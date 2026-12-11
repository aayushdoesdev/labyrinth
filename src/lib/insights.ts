import { daysInMonth, monthKey, parseDay, shiftMonth, weekdayMon0, type Day } from "./dates"

export type FlowTxn = {
  type: "expense" | "income" | "transfer"
  amount: number
  date: Day
  categoryId: number | null
  recurringRuleId: number | null
  consumableId: number | null
}

const isExpense = (t: FlowTxn) => t.type === "expense"
const isIncome = (t: FlowTxn) => t.type === "income"

export function totals(txns: FlowTxn[]) {
  let income = 0
  let expense = 0
  for (const t of txns) {
    if (isIncome(t)) income += t.amount
    else if (isExpense(t)) expense += t.amount
  }
  return { income, expense, net: income - expense }
}

export function inMonth(txns: FlowTxn[], month: string): FlowTxn[] {
  return txns.filter((t) => monthKey(t.date) === month)
}

/** Spending per category, largest first. */
export function byCategory(txns: FlowTxn[], kind: "expense" | "income" = "expense") {
  const map = new Map<number | null, number>()
  for (const t of txns) {
    if (t.type !== kind) continue
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount)
  }
  return [...map.entries()].map(([categoryId, total]) => ({ categoryId, total })).sort((a, b) => b.total - a.total)
}

/** Income and expense for each of the `count` months ending at `lastMonth`. */
export function monthlySeries(txns: FlowTxn[], lastMonth: string, count: number) {
  const months = Array.from({ length: count }, (_, i) => shiftMonth(lastMonth, i - count + 1))
  const rows = new Map(months.map((m) => [m, { month: m, income: 0, expense: 0 }]))
  for (const t of txns) {
    const row = rows.get(monthKey(t.date))
    if (!row) continue
    if (isIncome(t)) row.income += t.amount
    else if (isExpense(t)) row.expense += t.amount
  }
  return months.map((m) => {
    const r = rows.get(m)!
    const net = r.income - r.expense
    return { ...r, net, savingsRate: r.income > 0 ? net / r.income : null }
  })
}

/** Running total of spending for each day of a month. Days after `upTo` are null. */
export function cumulativeSpend(txns: FlowTxn[], month: string, upTo?: Day) {
  const [y, m] = month.split("-").map(Number)
  const days = daysInMonth(y, m - 1)
  const perDay = new Array<number>(days).fill(0)
  for (const t of txns) {
    if (!isExpense(t) || monthKey(t.date) !== month) continue
    perDay[parseDay(t.date).getUTCDate() - 1] += t.amount
  }
  let run = 0
  return perDay.map((v, i) => {
    run += v
    const date = `${month}-${String(i + 1).padStart(2, "0")}`
    return { day: i + 1, total: upTo && date > upTo ? null : run }
  })
}

/** Average spend by weekday (Mon…Sun) across the given range of days. */
export function weekdayPattern(txns: FlowTxn[]) {
  const sums = new Array<number>(7).fill(0)
  const daysSeen = new Array<Set<string>>(7).fill(null as never).map(() => new Set<string>())
  for (const t of txns) {
    if (!isExpense(t)) continue
    const w = weekdayMon0(t.date)
    sums[w] += t.amount
    daysSeen[w].add(t.date)
  }
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
  return labels.map((label, i) => ({ label, total: sums[i], days: daysSeen[i].size }))
}

/** Fixed = recurring bills, EMIs and consumable restocks. Variable = everything else. */
export function fixedVsVariable(txns: FlowTxn[]) {
  let fixed = 0
  let variable = 0
  for (const t of txns) {
    if (!isExpense(t)) continue
    if (t.recurringRuleId != null || t.consumableId != null) fixed += t.amount
    else variable += t.amount
  }
  return { fixed, variable }
}

/** Spend per day for every day in a month — used for the calendar heat. */
export function dailyNet(txns: FlowTxn[]) {
  const map = new Map<Day, { income: number; expense: number }>()
  for (const t of txns) {
    if (t.type === "transfer") continue
    const row = map.get(t.date) ?? { income: 0, expense: 0 }
    if (isIncome(t)) row.income += t.amount
    else row.expense += t.amount
    map.set(t.date, row)
  }
  return map
}
