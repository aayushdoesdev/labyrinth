import { addDays, addMonths, type Day } from "./dates"

export type RuleSchedule = {
  frequency: "weekly" | "monthly" | "yearly"
  interval: number
  startDate: Day
  endDate: Day | null
  totalInstallments: number | null
  installmentsPaidBefore: number
}

const HARD_CAP = 5000

/** The n-th (0-based) occurrence date of a rule, ignoring end/installment limits. */
export function nthOccurrence(rule: Pick<RuleSchedule, "frequency" | "interval" | "startDate">, n: number): Day {
  const step = Math.max(1, rule.interval) * n
  switch (rule.frequency) {
    case "weekly":
      return addDays(rule.startDate, 7 * step)
    case "monthly":
      return addMonths(rule.startDate, step)
    case "yearly":
      return addMonths(rule.startDate, 12 * step)
  }
}

/** How many occurrences this rule will produce inside the app, or null if open-ended. */
export function remainingCount(rule: RuleSchedule): number | null {
  if (rule.totalInstallments == null) return null
  return Math.max(0, rule.totalInstallments - rule.installmentsPaidBefore)
}

/** All occurrence dates of a rule that fall within [from, to], in order. */
export function expandRule(rule: RuleSchedule, from: Day, to: Day): Day[] {
  const out: Day[] = []
  const max = remainingCount(rule) ?? HARD_CAP
  for (let n = 0; n < Math.min(max, HARD_CAP); n++) {
    const d = nthOccurrence(rule, n)
    if (d > to) break
    if (rule.endDate && d > rule.endDate) break
    if (d >= from) out.push(d)
  }
  return out
}

/** The date of the final occurrence, if the rule ends. */
export function lastOccurrence(rule: RuleSchedule): Day | null {
  const count = remainingCount(rule)
  if (count != null) {
    if (count === 0) return null
    const last = nthOccurrence(rule, count - 1)
    return rule.endDate && last > rule.endDate ? lastBefore(rule, rule.endDate) : last
  }
  return rule.endDate ? lastBefore(rule, rule.endDate) : null
}

function lastBefore(rule: RuleSchedule, end: Day): Day | null {
  const all = expandRule({ ...rule, endDate: null, totalInstallments: null }, rule.startDate, end)
  return all.at(-1) ?? null
}

export type Occurrence = { date: Day; ruleId: number }

/**
 * Occurrences of a rule in [from, to] that still need action:
 * not yet recorded as a transaction and not skipped on purpose.
 */
export function pendingOccurrences(
  rule: RuleSchedule & { id: number },
  from: Day,
  to: Day,
  done: ReadonlySet<string>
): Occurrence[] {
  return expandRule(rule, from, to)
    .filter((date) => !done.has(occurrenceKey(rule.id, date)))
    .map((date) => ({ date, ruleId: rule.id }))
}

export function occurrenceKey(ruleId: number, date: Day): string {
  return `${ruleId}:${date}`
}

/** Normalised monthly cost of a rule (yearly ÷ 12, weekly × 52/12). */
export function monthlyEquivalent(amount: number, rule: Pick<RuleSchedule, "frequency" | "interval">): number {
  const i = Math.max(1, rule.interval)
  switch (rule.frequency) {
    case "weekly":
      return (amount * 52) / 12 / i
    case "monthly":
      return amount / i
    case "yearly":
      return amount / 12 / i
  }
}

export function describeSchedule(rule: Pick<RuleSchedule, "frequency" | "interval">): string {
  const i = Math.max(1, rule.interval)
  const unit = { weekly: "week", monthly: "month", yearly: "year" }[rule.frequency]
  if (i === 1) return { weekly: "Weekly", monthly: "Monthly", yearly: "Yearly" }[rule.frequency]
  return `Every ${i} ${unit}s`
}
