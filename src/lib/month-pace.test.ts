import { describe, expect, it } from "vitest"
import { monthPace } from "./month-pace"

const t = (date: string, amount: number, extra: Partial<{ type: string; accountId: number; toAccountId: number | null; recurringRuleId: number | null; consumableId: number | null }> = {}) => ({
  type: "expense",
  status: "posted",
  accountId: 1,
  toAccountId: null,
  recurringRuleId: null,
  consumableId: null,
  date,
  amount,
  ...extra,
})

describe("monthPace", () => {
  const inMain = new Set([1, 2])
  const txns = [
    t("2026-12-01", 9500000, { type: "income", recurringRuleId: 1 }), // salary
    t("2026-12-05", 2200000, { recurringRuleId: 2 }), // rent
    t("2026-12-03", 300000), // groceries
    t("2026-12-08", 500000), // shopping
    t("2026-12-09", 270000, { consumableId: 1 }), // protein restock
    t("2026-12-10", 200000, { type: "transfer", toAccountId: 2 }), // ATM, stays in main
    t("2026-12-11", 100000, { accountId: 9 }), // an account outside main
    t("2026-11-30", 999900), // last month
  ]

  it("works out the start of the month and what it adds", () => {
    // 12 Dec: +95,000 − 22,000 − 3,000 − 5,000 − 2,700 = +62,300 so far.
    const p = monthPace({ today: "2026-12-12", main: 30000000, monthTxns: txns, inMain, usualPerDay: 100000, projectedEnd: 31000000 })
    expect(p.startBalance).toBe(30000000 - 6230000)
    expect(p.saving).toBe(31000000 - (30000000 - 6230000))
  })

  it("compares day-to-day spending with the usual pace", () => {
    const p = monthPace({ today: "2026-12-12", main: 30000000, monthTxns: txns, inMain, usualPerDay: 100000, projectedEnd: 0 })
    expect(p.everydaySoFar).toBe(800000) // groceries + shopping only
    expect(p.everydayExpected).toBe(1200000) // ₹1,000 × 12 days
    expect(p.everydayMonth).toBe(3100000)
    expect(p.daysLeft).toBe(19)
    // (₹31,000 − ₹8,000) over 19 days = ₹1,210.5 → ₹1,210
    expect(p.perDayToStayUsual).toBe(121000)
  })

  it("never suggests a negative daily amount", () => {
    const p = monthPace({ today: "2026-12-12", main: 0, monthTxns: [t("2026-12-02", 9000000)], inMain, usualPerDay: 100000, projectedEnd: 0 })
    expect(p.perDayToStayUsual).toBe(0)
  })
})
