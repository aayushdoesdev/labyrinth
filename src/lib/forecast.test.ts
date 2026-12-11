import { describe, expect, it } from "vitest"
import { buildForecast, safeToSpend, type ForecastEvent } from "./forecast"

const ev = (date: string, amount: number, label = "x"): ForecastEvent => ({ date, amount, label, source: "recurring", refId: 1 })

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
})
