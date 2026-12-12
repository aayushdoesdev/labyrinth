import { addDays, daysBetween, eachDay, monthEnd, type Day } from "./dates"

export type ForecastEvent = {
  date: Day
  /** Signed effect on the main balance, in paise. */
  amount: number
  label: string
  /**
   * recurring: a bill or salary rule. planned: a one-off plan. restock: a pack running out.
   * goal: a savings goal's purchase. usual: estimated day-to-day spending.
   * trial: a purchase being tried out on the Outlook page, not saved.
   */
  source: "recurring" | "planned" | "restock" | "goal" | "usual" | "trial"
  /** For recurring: rule id; planned: transaction id; restock: consumable id; goal: goal id; usual: 0; trial: a local id. */
  refId: number
}

export type ForecastPoint = {
  date: Day
  balance: number
  inflow: number
  outflow: number
  events: ForecastEvent[]
}

export type Forecast = {
  series: ForecastPoint[]
  lowest: { date: Day; balance: number }
  endOfMonth: number
  end: number
}

/**
 * Walk forward day by day from today's real balance, applying every
 * expected event. Anything overdue (dated before today) lands on today,
 * because it still has to happen.
 */
export function buildForecast(startBalance: number, today: Day, to: Day, events: ForecastEvent[]): Forecast {
  const byDay = new Map<Day, ForecastEvent[]>()
  for (const e of events) {
    const d = e.date < today ? today : e.date
    if (d > to) continue
    const list = byDay.get(d) ?? []
    list.push(e)
    byDay.set(d, list)
  }

  let balance = startBalance
  const series: ForecastPoint[] = []
  let lowest = { date: today, balance: startBalance }
  const eom = monthEnd(today)
  let endOfMonth = startBalance

  for (const date of eachDay(today, to)) {
    const evs = byDay.get(date) ?? []
    let inflow = 0
    let outflow = 0
    for (const e of evs) {
      if (e.amount >= 0) inflow += e.amount
      else outflow += -e.amount
    }
    balance += inflow - outflow
    series.push({ date, balance, inflow, outflow, events: evs })
    if (balance < lowest.balance) lowest = { date, balance }
    if (date === eom) endOfMonth = balance
  }

  return { series, lowest, endOfMonth, end: balance }
}

export type SafeToSpend = {
  perDay: number
  /** Balance plus everything expected before `until`, minus everything due before it. */
  free: number
  /** Bills and planned spends due before `until`. */
  committed: number
  /** Exclusive end of the period: your next payday, or the 1st of next month. */
  until: Day
  days: number
  /** The next recurring income (salary). One-off incomes never end the period. */
  nextIncome: ForecastEvent | null
  /** Set when a bill due mid-period, before enough money arrives, is what caps the daily amount. */
  limitedBy: ForecastEvent | null
}

/**
 * How much you can spend each day until your next payday (or month end)
 * without coming up short for anything already due in that time.
 *
 * Only a recurring income ends the period: a friend paying back ₹1,000 is money
 * coming in, not a payday. Money only counts from the day it arrives, so every
 * bill date is also a checkpoint: the daily amount must leave enough to pay it.
 */
export function safeToSpend(balance: number, today: Day, events: ForecastEvent[]): SafeToSpend {
  const upcoming = events
    .map((e) => (e.date < today ? { ...e, date: today } : e))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  const nextIncome = upcoming.find((e) => e.source === "recurring" && e.amount > 0 && e.date > today) ?? null
  const until = nextIncome ? nextIncome.date : addDays(monthEnd(today), 1)
  const days = Math.max(1, daysBetween(today, until))
  const within = upcoming.filter((e) => e.date < until)
  const committed = within.filter((e) => e.amount < 0).reduce((sum, e) => sum - e.amount, 0)
  const free = balance + within.reduce((sum, e) => sum + e.amount, 0)

  // Spending k days' allowance before a bill on day today+k must still leave enough to pay it.
  let rate = free / days
  let limitedBy: ForecastEvent | null = null
  let running = balance
  for (let i = 0; i < within.length; ) {
    const date = within[i].date
    let biggestBill: ForecastEvent | null = null
    for (; i < within.length && within[i].date === date; i++) {
      const e = within[i]
      running += e.amount
      if (e.amount < 0 && (!biggestBill || e.amount < biggestBill.amount)) biggestBill = e
    }
    if (!biggestBill) continue
    if (running < 0) {
      rate = 0
      limitedBy = biggestBill
      break
    }
    const k = daysBetween(today, date)
    if (k >= 1 && running / k < rate) {
      rate = running / k
      limitedBy = biggestBill
    }
  }

  // Whole rupees: a daily allowance in paise is false precision.
  const perDay = Math.max(0, Math.floor(rate / 100) * 100)
  return { perDay, free, committed, until, days, nextIncome, limitedBy }
}
