import { addDays, daysBetween, eachDay, type Day } from "./dates"
import type { ForecastEvent } from "./forecast"

/** Cookie holding the "include usual spending" switch: "0" means off. */
export const USUAL_COOKIE = "lb_usual"

/** How far back to look when working out your usual day-to-day spending. */
export const USUAL_LOOKBACK_DAYS = 90
/** With less history than this, there isn't enough to call anything "usual". */
const MIN_DAYS = 14
/** The most expensive days are left out, so a one-off laptop doesn't count as everyday spending. */
const DROP_TOP_SHARE = 0.05

export type UsualSpend = {
  /** Average day-to-day spending, in paise per day (whole rupees). */
  perDay: number
  /** How many days of history it was worked out from. */
  days: number
}

type Txn = { type: string; status: string; amount: number; accountId: number; date: Day; recurringRuleId: number | null; consumableId: number | null }

/**
 * Your average daily spending on things that aren't already in the forecast:
 * food, transport, shopping and so on. Bills from recurring rules and pack
 * restocks are left out (the forecast has those already), and so are the
 * priciest 5% of days. Days with no spending count as ₹0.
 *
 * `from`–`to` is the window to average over (inclusive). If your history starts
 * later than `from`, the window starts at your first entry. With fewer than
 * `minDays` days of history it returns 0.
 */
export function usualDailySpend(txns: Txn[], from: Day, to: Day, inMain: Set<number>, minDays = MIN_DAYS): UsualSpend {
  const counted = txns.filter(
    (t) => t.type === "expense" && t.status === "posted" && inMain.has(t.accountId) && t.recurringRuleId == null && t.consumableId == null
  )
  const first = txns.reduce<Day | null>((min, t) => (t.status === "posted" && (!min || t.date < min) ? t.date : min), null)
  const start = first && first > from ? first : from
  const days = daysBetween(start, to) + 1
  if (!first || days < minDays) return { perDay: 0, days: Math.max(0, days) }

  const byDay = new Map<Day, number>()
  for (const t of counted) if (t.date >= start && t.date <= to) byDay.set(t.date, (byDay.get(t.date) ?? 0) + t.amount)
  const totals = eachDay(start, to)
    .map((d) => byDay.get(d) ?? 0)
    .sort((a, b) => a - b)
  const kept = totals.slice(0, totals.length - Math.ceil(totals.length * DROP_TOP_SHARE))
  const mean = kept.reduce((s, n) => s + n, 0) / kept.length
  return { perDay: Math.round(mean / 100) * 100, days }
}

/** One "Usual spending" event a day, from the day after `today` through `to`. */
export function usualEvents(perDay: number, today: Day, to: Day): ForecastEvent[] {
  if (perDay <= 0) return []
  const from = addDays(today, 1)
  if (from > to) return []
  return eachDay(from, to).map((date) => ({ date, amount: -perDay, label: "Usual spending", source: "usual", refId: 0 }))
}
