/**
 * Calendar-day helpers. A "day" is a `YYYY-MM-DD` string with no time or timezone.
 * "Today" is always computed in India time, so a server running in UTC
 * never files a 1 a.m. expense under yesterday.
 */

export type Day = string

export const APP_TIMEZONE = "Asia/Kolkata"

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

export function todayIST(now: Date = new Date()): Day {
  return dayFormatter.format(now)
}

export function isDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseDay(value).getTime())
}

/** Parse as UTC midnight so arithmetic never crosses a DST/timezone boundary. */
export function parseDay(day: Day): Date {
  return new Date(`${day}T00:00:00Z`)
}

export function toDay(date: Date): Day {
  return date.toISOString().slice(0, 10)
}

export function addDays(day: Day, n: number): Day {
  const d = parseDay(day)
  d.setUTCDate(d.getUTCDate() + n)
  return toDay(d)
}

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
}

/**
 * Add months, keeping the anchor day-of-month and clamping to month end.
 * addMonths("2026-01-31", 1) → "2026-02-28"; addMonths("2026-01-31", 2) → "2026-03-31".
 */
export function addMonths(day: Day, n: number): Day {
  const d = parseDay(day)
  const anchor = d.getUTCDate()
  const total = d.getUTCFullYear() * 12 + d.getUTCMonth() + n
  const year = Math.floor(total / 12)
  const month = total - year * 12
  const date = Math.min(anchor, daysInMonth(year, month))
  return toDay(new Date(Date.UTC(year, month, date)))
}

/** Whole days from a to b (b − a). */
export function daysBetween(a: Day, b: Day): number {
  return Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86_400_000)
}

export function monthKey(day: Day): string {
  return day.slice(0, 7)
}

export function monthStart(day: Day): Day {
  return `${day.slice(0, 7)}-01`
}

export function monthEnd(day: Day): Day {
  const d = parseDay(day)
  return toDay(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), daysInMonth(d.getUTCFullYear(), d.getUTCMonth()))))
}

export function shiftMonth(month: string, n: number): string {
  return monthKey(addMonths(`${month}-01`, n))
}

/** 0 = Monday … 6 = Sunday (Indian calendars usually start on Monday). */
export function weekdayMon0(day: Day): number {
  return (parseDay(day).getUTCDay() + 6) % 7
}

export function minDay(a: Day, b: Day): Day {
  return a < b ? a : b
}

export function maxDay(a: Day, b: Day): Day {
  return a > b ? a : b
}

export function eachDay(from: Day, to: Day): Day[] {
  const out: Day[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}

const fmtCache = new Map<string, Intl.DateTimeFormat>()
/** Format a day for display, e.g. formatDay("2026-12-14", { day: "numeric", month: "short" }) → "14 Dec". */
export function formatDay(day: Day, opts: Intl.DateTimeFormatOptions): string {
  const key = JSON.stringify(opts)
  let f = fmtCache.get(key)
  if (!f) {
    f = new Intl.DateTimeFormat("en-IN", { ...opts, timeZone: "UTC" })
    fmtCache.set(key, f)
  }
  return f.format(parseDay(day))
}

export function formatMonth(month: string, long = true): string {
  return formatDay(`${month}-01`, { month: long ? "long" : "short", year: "numeric" })
}

/** "Today", "Tomorrow", "Yesterday", "in 5 days", "3 days ago". */
export function relativeDay(day: Day, today: Day): string {
  const n = daysBetween(today, day)
  if (n === 0) return "Today"
  if (n === 1) return "Tomorrow"
  if (n === -1) return "Yesterday"
  return n > 0 ? `in ${n} days` : `${-n} days ago`
}
