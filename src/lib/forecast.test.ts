import { describe, expect, it } from "vitest"
import { buildForecast, safeToSpend, type ForecastEvent } from "./forecast"

const ev = (date: string, amount: number, label = "x", source: ForecastEvent["source"] = "recurring"): ForecastEvent => ({ date, amount, label, source, refId: 1 })

describe("forecast", () => {
  const events = [ev("2026-12-14", -420000, "EMI"), ev("2026-12-18", -195000, "Claude"), ev("2027-01-01", 5800000, "Salary"), ev("2026-12-09", -50000, "Overdue")]

  it("walks the balance forward and finds the lowest point", () => {
    const f = buildForecast(1000000, "2026-12-11", "2027-01-05", events)
    expect(f.series[0].balance).toBe(950000) // overdue item lands today
    expect(f.lowest).toEqual({ date: "2026-12-18", balance: 335000 })
    expect(f.endOfMonth).toBe(335000)
    expect(f.end).toBe(6135000)
  })

  it("splits what's free over the days until the next income", () => {
    const s = safeToSpend(1000000, "2026-12-11", events)
    expect(s.until).toBe("2027-01-01")
    expect(s.committed).toBe(665000)
    expect(s.days).toBe(21)
    expect(s.perDay).toBe(15900) // ₹159.52 a day, rounded down to ₹159
  })

  it("never goes negative", () => {
    expect(safeToSpend(100, "2026-12-11", events).perDay).toBe(0)
  })

  it("does not treat a one-off income as payday", () => {
    // ₹1,00,000 in the bank, a friend returns ₹1,000 on the 14th, Claude ₹2,000 the same day, no salary rule.
    const s = safeToSpend(10000000, "2026-12-11", [ev("2026-12-14", 100000, "From friend", "planned"), ev("2026-12-14", -200000, "Claude Pro")])
    expect(s.nextIncome).toBeNull()
    expect(s.until).toBe("2027-01-01")
    expect(s.days).toBe(21)
    expect(s.free).toBe(9900000)
    expect(s.perDay).toBe(471400) // ₹99,000 over 21 days = ₹4,714, not ₹33,333
    expect(s.limitedBy).toBeNull()
  })

  it("keeps enough back for a bill that lands before the money does", () => {
    // ₹1,000 now, rent ₹900 on the 13th, ₹5,000 back from a friend on the 15th.
    const s = safeToSpend(100000, "2026-12-11", [ev("2026-12-13", -90000, "Rent"), ev("2026-12-15", 500000, "From friend", "planned")])
    expect(s.perDay).toBe(5000) // ₹100 left for 2 days before rent, not ₹5,100 / 20 days
    expect(s.limitedBy?.label).toBe("Rent")
  })

  it("is zero when a bill can't be covered", () => {
    const s = safeToSpend(100000, "2026-12-11", [ev("2026-12-13", -200000, "Rent"), ev("2026-12-20", 900000, "Salary")])
    expect(s.perDay).toBe(0)
    expect(s.limitedBy?.label).toBe("Rent")
  })
})
