import { describe, expect, it } from "vitest"
import { buildForecast, type ForecastEvent } from "./forecast"
import { goalStatus } from "./goals"

const ev = (date: string, amount: number, label = "x", source: ForecastEvent["source"] = "recurring"): ForecastEvent => ({ date, amount, label, source, refId: 1 })

describe("goalStatus", () => {
  const guitar = { target: 2000000, saved: 800000, targetDate: "2027-02-14" }

  it("works out what's left and the monthly amount", () => {
    const f = buildForecast(5000000, "2026-12-12", "2027-05-31", [ev("2027-02-14", -2000000, "Guitar", "goal")])
    const s = goalStatus(guitar, "2026-12-12", f.series)
    expect(s.remaining).toBe(1200000)
    expect(s.percent).toBe(40)
    expect(s.monthsLeft).toBe(3) // 64 days
    expect(s.perMonth).toBe(400000)
    expect(s.check).toBe("covered")
  })

  it("says when the balance would run short before the purchase", () => {
    const f = buildForecast(1000000, "2026-12-12", "2027-05-31", [ev("2027-02-14", -2000000, "Guitar", "goal"), ev("2027-03-01", 9500000, "Salary")])
    const s = goalStatus(guitar, "2026-12-12", f.series)
    expect(s.check).toBe("short")
    expect(s.shortBy).toBe(1000000)
    expect(s.shortOn).toBe("2027-02-14")
  })

  it("can't check a date past the end of the forecast", () => {
    const f = buildForecast(1000000, "2026-12-12", "2027-01-31", [])
    expect(goalStatus(guitar, "2026-12-12", f.series).check).toBe("beyond")
  })

  it("handles a goal that's fully saved or overdue", () => {
    const f = buildForecast(1000000, "2026-12-12", "2027-05-31", [])
    expect(goalStatus({ ...guitar, saved: 2000000 }, "2026-12-12", f.series)).toMatchObject({ remaining: 0, perMonth: 0, percent: 100 })
    expect(goalStatus({ ...guitar, targetDate: "2026-12-01" }, "2026-12-12", f.series)).toMatchObject({ overdue: true, monthsLeft: 0, perMonth: 1200000 })
  })
})
