import { describe, expect, it } from "vitest"
import { byCategory, cumulativeSpend, fixedVsVariable, monthlySeries, type FlowTxn } from "./insights"

const t = (over: Partial<FlowTxn>): FlowTxn => ({ type: "expense", amount: 100, date: "2026-12-01", categoryId: 1, recurringRuleId: null, consumableId: null, ...over })

describe("insights", () => {
  const txns = [
    t({ amount: 500, categoryId: 1 }),
    t({ amount: 300, categoryId: 2, date: "2026-12-03" }),
    t({ amount: 200, categoryId: 1, recurringRuleId: 4, date: "2026-12-03" }),
    t({ type: "income", amount: 5000, categoryId: 9, date: "2026-11-30" }),
    t({ type: "transfer", amount: 999 }),
  ]

  it("groups by category, ignoring transfers", () => {
    expect(byCategory(txns)).toEqual([
      { categoryId: 1, total: 700 },
      { categoryId: 2, total: 300 },
    ])
  })

  it("builds monthly totals with savings rate", () => {
    const s = monthlySeries(txns, "2026-12", 2)
    expect(s[0]).toMatchObject({ month: "2026-11", income: 5000, expense: 0, savingsRate: 1 })
    expect(s[1]).toMatchObject({ month: "2026-12", income: 0, expense: 1000, savingsRate: null })
  })

  it("runs a cumulative total and stops at today", () => {
    const c = cumulativeSpend(txns, "2026-12", "2026-12-03")
    expect(c[0].total).toBe(500)
    expect(c[2].total).toBe(1000)
    expect(c[3].total).toBeNull()
  })

  it("splits fixed and variable spending", () => {
    expect(fixedVsVariable(txns)).toEqual({ fixed: 200, variable: 800 })
  })
})
