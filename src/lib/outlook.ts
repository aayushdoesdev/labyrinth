import { monthKey, type Day } from "./dates"
import type { ForecastEvent, ForecastPoint } from "./forecast"

export type Pending = {
  /** Expected money in, not yet received (salary not ticked, someone paying you back). */
  incoming: number
  /** Expected money out, not yet paid (bills, EMIs, planned purchases, goals, restocks). */
  outgoing: number
  /** Estimated day-to-day spending over the same days (0 when it's switched off). */
  usual: number
  /** Today's balance after everything above has happened. */
  projected: number
  /** Events dated before `today` that still haven't been ticked. They count as happening today. */
  overdue: number
  inItems: ForecastEvent[]
  outItems: ForecastEvent[]
}

/**
 * What your balance would be once everything still pending up to `until` (inclusive)
 * has gone through. Overdue items count too: they still have to happen.
 */
export function pendingUntil(balance: number, today: Day, until: Day, events: ForecastEvent[]): Pending {
  const all = events.filter((e) => e.amount !== 0 && e.date <= until)
  const usual = all.filter((e) => e.source === "usual").reduce((s, e) => s - e.amount, 0)
  const within = all.filter((e) => e.source !== "usual").sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  const inItems = within.filter((e) => e.amount > 0)
  const outItems = within.filter((e) => e.amount < 0)
  const incoming = inItems.reduce((s, e) => s + e.amount, 0)
  const outgoing = outItems.reduce((s, e) => s - e.amount, 0)
  return {
    incoming,
    outgoing,
    usual,
    projected: balance + incoming - outgoing - usual,
    overdue: within.filter((e) => e.date < today).length,
    inItems,
    outItems,
  }
}

export type MonthOutlook = {
  month: string
  /** Balance at the start of the month (or today, for the current month). */
  opening: number
  income: number
  expense: number
  closing: number
  lowest: { date: Day; balance: number }
  events: (ForecastEvent & { date: Day })[]
}

/**
 * Roll a day-by-day forecast series up into calendar months: what you start with,
 * what comes in, what goes out, where you end and how low you dip on the way.
 */
export function monthlyOutlook(startBalance: number, series: ForecastPoint[]): MonthOutlook[] {
  const months: MonthOutlook[] = []
  let prev = startBalance
  let cur: MonthOutlook | null = null
  for (const p of series) {
    const m = monthKey(p.date)
    if (!cur || cur.month !== m) {
      cur = { month: m, opening: prev, income: 0, expense: 0, closing: prev, lowest: { date: p.date, balance: Infinity }, events: [] }
      months.push(cur)
    }
    cur.income += p.inflow
    cur.expense += p.outflow
    cur.closing = p.balance
    if (p.balance < cur.lowest.balance) cur.lowest = { date: p.date, balance: p.balance }
    // Events on a series point already have overdue ones moved to that day.
    for (const e of p.events) cur.events.push({ ...e, date: p.date })
    prev = p.balance
  }
  return months
}
