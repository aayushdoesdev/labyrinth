import { describe, expect, it } from "vitest"
import { buildForecast, type ForecastEvent } from "./forecast"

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
})
