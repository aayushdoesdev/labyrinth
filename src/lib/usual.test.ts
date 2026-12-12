import { describe, expect, it } from "vitest"
import { addDays, eachDay } from "./dates"
import { usualDailySpend, usualEvents } from "./usual"

const t = (date: string, amount: number, extra: Partial<{ type: string; status: string; accountId: number; recurringRuleId: number | null; consumableId: number | null }> = {}) => ({
  type: "expense",
  status: "posted",
  accountId: 1,
  recurringRuleId: null,
  consumableId: null,
  date,
  amount,
  ...extra,
})

describe("usualDailySpend", () => {
  const main = new Set([1])

  it("averages day-to-day spending, counting quiet days as zero", () => {
    // 20 days, ₹200 spent every other day. The priciest day (one ₹200 day) is dropped:
    // 9 × ₹200 over 19 days = ₹94.7 → ₹95 a day.
    const days = eachDay("2026-11-01", "2026-11-20")
    const txns = days.filter((_, i) => i % 2 === 0).map((d) => t(d, 20000))
    expect(usualDailySpend(txns, "2026-11-01", "2026-11-20", main)).toEqual({ perDay: 9500, days: 20 })
  })

  it("leaves out bills, restocks, income, plans, transfers and accounts outside main", () => {
    const days = eachDay("2026-11-01", "2026-11-20")
    const txns = [
      ...days.map((d) => t(d, 10000)),
      t("2026-11-05", 2200000, { recurringRuleId: 1 }),
      t("2026-11-06", 270000, { consumableId: 1 }),
      t("2026-11-07", 9500000, { type: "income" }),
      t("2026-11-08", 500000, { status: "planned" }),
      t("2026-11-09", 200000, { type: "transfer" }),
      t("2026-11-10", 500000, { accountId: 9 }),
    ]
    expect(usualDailySpend(txns, "2026-11-01", "2026-11-20", main).perDay).toBe(10000)
  })

  it("drops the priciest days so a one-off purchase doesn't count as usual", () => {
    const days = eachDay("2026-11-01", "2026-11-20")
    const txns = [...days.map((d) => t(d, 10000)), t("2026-11-15", 8000000)]
    expect(usualDailySpend(txns, "2026-11-01", "2026-11-20", main).perDay).toBe(10000)
  })

  it("starts at your first entry, and needs two weeks of history", () => {
    expect(usualDailySpend([t("2026-11-15", 10000)], "2026-09-01", "2026-11-20", main)).toEqual({ perDay: 0, days: 6 })
    const txns = eachDay("2026-11-01", "2026-11-20").map((d) => t(d, 10000))
    expect(usualDailySpend(txns, "2026-08-01", "2026-11-20", main)).toEqual({ perDay: 10000, days: 20 })
  })
})

describe("usualEvents", () => {
  it("adds one event a day from tomorrow", () => {
    const evs = usualEvents(10000, "2026-12-12", addDays("2026-12-12", 3))
    expect(evs.map((e) => [e.date, e.amount])).toEqual([
      ["2026-12-13", -10000],
      ["2026-12-14", -10000],
      ["2026-12-15", -10000],
    ])
    expect(usualEvents(0, "2026-12-12", "2026-12-20")).toEqual([])
  })
})

describe("usualDailySpend with a shorter minimum", () => {
  it("gives a rough figure from a few days of history", () => {
    const txns = ["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"].map((date) => ({
      type: "expense", status: "posted", amount: 40000, accountId: 1, date, recurringRuleId: null, consumableId: null,
    }))
    const from = "2026-09-13", to = "2026-12-11"
    expect(usualDailySpend(txns, from, to, new Set([1])).perDay).toBe(0)
    const rough = usualDailySpend(txns, from, to, new Set([1]), 3)
    expect(rough.days).toBe(4)
    expect(rough.perDay).toBe(40000)
  })
})
