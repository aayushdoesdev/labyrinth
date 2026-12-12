import { eachDay, monthEnd, type Day } from "./dates"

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
