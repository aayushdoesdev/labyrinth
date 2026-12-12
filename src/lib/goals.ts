import { daysBetween, type Day } from "./dates"
import type { ForecastPoint } from "./forecast"

export type GoalStatus = {
  remaining: number
  /** 0–100. */
  percent: number
  /** Whole months left until the target date, at least 1 while it's still ahead. */
  monthsLeft: number
  /** How much to put aside each month to get there (whole rupees, rounded up). */
  perMonth: number
  overdue: boolean
  /**
   * covered: your forecast balance never goes below zero up to the purchase.
   * short: it would, by `shortBy` on `shortOn`.
   * beyond: the date is past the end of the forecast, so it can't be checked.
   */
  check: "covered" | "short" | "beyond"
  shortBy: number
  shortOn: Day | null
}

const DAYS_PER_MONTH = 30.44

/**
 * How a goal is doing. `series` is a forecast that already includes the goal's
 * purchase on its date, so "covered" means you can afford it on that day
 * without your balance going below zero at any point before then.
 */
export function goalStatus(goal: { target: number; saved: number; targetDate: Day }, today: Day, series: ForecastPoint[]): GoalStatus {
  const remaining = Math.max(0, goal.target - goal.saved)
  const percent = goal.target > 0 ? Math.min(100, Math.round((goal.saved / goal.target) * 100)) : 0
  const days = daysBetween(today, goal.targetDate)
  const overdue = days < 0
  const monthsLeft = overdue ? 0 : Math.max(1, Math.ceil(days / DAYS_PER_MONTH))
  const perMonth = remaining === 0 ? 0 : Math.ceil(remaining / Math.max(1, monthsLeft) / 100) * 100

  const last = series.at(-1)?.date
  if (!last || goal.targetDate > last) return { remaining, percent, monthsLeft, perMonth, overdue, check: "beyond", shortBy: 0, shortOn: null }
  let low: ForecastPoint | null = null
  for (const p of series) {
    if (p.date > goal.targetDate) break
    if (!low || p.balance < low.balance) low = p
  }
  const short = low != null && low.balance < 0
  return {
    remaining,
    percent,
    monthsLeft,
    perMonth,
    overdue,
    check: short ? "short" : "covered",
    shortBy: short ? -low!.balance : 0,
    shortOn: short ? low!.date : null,
  }
}
