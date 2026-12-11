import { describe, expect, it } from "vitest"
import { expandRule, lastOccurrence, monthlyEquivalent, occurrenceKey, pendingOccurrences, type RuleSchedule } from "./recurrence"

const monthly = (over: Partial<RuleSchedule> = {}): RuleSchedule => ({
  frequency: "monthly",
  interval: 1,
  startDate: "2026-01-31",
  endDate: null,
  totalInstallments: null,
  installmentsPaidBefore: 0,
  ...over,
})

describe("recurrence", () => {
  it("expands monthly rules with month-end clamping", () => {
    expect(expandRule(monthly(), "2026-01-01", "2026-04-30")).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
    ])
  })

  it("only returns occurrences inside the window", () => {
    expect(expandRule(monthly({ startDate: "2026-01-14" }), "2026-03-01", "2026-04-30")).toEqual(["2026-03-14", "2026-04-14"])
  })

  it("stops after the EMI's last installment", () => {
    const emi = monthly({ startDate: "2026-01-05", totalInstallments: 24, installmentsPaidBefore: 21 })
    expect(expandRule(emi, "2026-01-01", "2030-01-01")).toEqual(["2026-01-05", "2026-02-05", "2026-03-05"])
    expect(lastOccurrence(emi)).toBe("2026-03-05")
  })

  it("respects end dates and weekly intervals", () => {
    const fortnightly: RuleSchedule = { ...monthly(), frequency: "weekly", interval: 2, startDate: "2026-12-01", endDate: "2026-12-31" }
    expect(expandRule(fortnightly, "2026-12-01", "2027-02-01")).toEqual(["2026-12-01", "2026-12-15", "2026-12-29"])
  })

  it("filters out paid or skipped occurrences", () => {
    const rule = { ...monthly({ startDate: "2026-10-18" }), id: 7 }
    const done = new Set([occurrenceKey(7, "2026-11-18")])
    expect(pendingOccurrences(rule, "2026-10-01", "2026-12-31", done).map((o) => o.date)).toEqual(["2026-10-18", "2026-12-18"])
  })

  it("normalises to a monthly cost", () => {
    expect(monthlyEquivalent(1200, { frequency: "yearly", interval: 1 })).toBe(100)
    expect(monthlyEquivalent(300, { frequency: "weekly", interval: 1 })).toBe(1300)
  })
})
