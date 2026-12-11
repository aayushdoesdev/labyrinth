import { addDays, daysBetween, eachDay, monthEnd, type Day } from "./dates"

export type ForecastEvent = {
  date: Day
  /** Signed effect on the main balance, in paise. */
  amount: number
  label: string
  source: "recurring" | "planned" | "restock"
  /** For recurring: rule id; for planned: transaction id; for restock: consumable id. */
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
  /** Money left after everything committed until the next income arrives. */
  free: number
  committed: number
  until: Day
  days: number
  nextIncome: ForecastEvent | null
}

/**
 * How much you can spend per day until money next comes in, after
 * setting aside every expense already committed before then.
 */
export function safeToSpend(balance: number, today: Day, events: ForecastEvent[]): SafeToSpend {
  const upcoming = events
    .map((e) => (e.date < today ? { ...e, date: today } : e))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  const nextIncome = upcoming.find((e) => e.amount > 0 && e.date > today) ?? null
  const until = nextIncome ? nextIncome.date : addDays(monthEnd(today), 1)
  const committed = upcoming
    .filter((e) => e.amount < 0 && e.date < until)
    .reduce((sum, e) => sum - e.amount, 0)
  const days = Math.max(1, daysBetween(today, until))
  const free = balance - committed
  // Whole rupees: a daily allowance in paise is false precision.
  const perDay = Math.max(0, Math.floor(free / days / 100) * 100)
  return { perDay, free, committed, until, days, nextIncome }
}
