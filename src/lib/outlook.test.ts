import { describe, expect, it } from "vitest"
import { buildForecast, type ForecastEvent } from "./forecast"
import { monthlyOutlook, pendingUntil } from "./outlook"

const ev = (date: string, amount: number, label = "x", source: ForecastEvent["source"] = "recurring"): ForecastEvent => ({ date, amount, label, source, refId: 1 })

describe("pendingUntil", () => {
  const events = [
    ev("2026-12-09", -50000, "Overdue bill"),
    ev("2026-12-20", -420000, "EMI"),
    ev("2026-12-28", 200000, "Friend pays back", "planned"),
    ev("2027-01-01", 5800000, "Salary"),
  ]

  it("adds pending income and takes away pending bills up to the date", () => {
    const p = pendingUntil(1000000, "2026-12-12", "2026-12-31", events)
    expect(p.incoming).toBe(200000)
    expect(p.outgoing).toBe(470000)
    expect(p.projected).toBe(730000)
    expect(p.overdue).toBe(1)
    expect(p.inItems.map((e) => e.label)).toEqual(["Friend pays back"])
    expect(p.outItems.map((e) => e.label)).toEqual(["Overdue bill", "EMI"])
  })

  it("leaves out anything after the date", () => {
    expect(pendingUntil(1000000, "2026-12-12", "2026-12-15", events).projected).toBe(950000)
  })
})

describe("monthlyOutlook", () => {
  it("rolls days up into months, with a big purchase in February", () => {
    const events = [
      ev("2027-01-01", 5000000, "Salary"),
      ev("2027-02-01", 5000000, "Salary"),
      ev("2027-02-14", -2000000, "Guitar", "planned"),
      ev("2027-01-05", -1500000, "Rent"),
      ev("2027-02-05", -1500000, "Rent"),
    ]
    const f = buildForecast(1000000, "2026-12-12", "2027-02-28", events)
    const months = monthlyOutlook(1000000, f.series)
    expect(months.map((m) => m.month)).toEqual(["2026-12", "2027-01", "2027-02"])

    const [dec, jan, feb] = months
    expect(dec).toMatchObject({ opening: 1000000, income: 0, expense: 0, closing: 1000000 })
    expect(jan).toMatchObject({ opening: 1000000, income: 5000000, expense: 1500000, closing: 4500000 })
    expect(feb).toMatchObject({ opening: 4500000, income: 5000000, expense: 3500000, closing: 6000000 })
    expect(feb.lowest).toEqual({ date: "2027-02-14", balance: 6000000 })
    expect(feb.events.map((e) => e.label)).toEqual(["Salary", "Rent", "Guitar"])
  })

  it("finds the dip inside a month", () => {
    const f = buildForecast(100000, "2027-01-01", "2027-01-31", [ev("2027-01-10", -300000, "Guitar"), ev("2027-01-20", 500000, "Salary")])
    const [jan] = monthlyOutlook(100000, f.series)
    expect(jan.lowest).toEqual({ date: "2027-01-10", balance: -200000 })
    expect(jan.closing).toBe(300000)
  })
})

describe("pendingUntil with usual spending", () => {
  it("keeps usual spending out of the bill list but in the projection", () => {
    const events = [ev("2026-12-20", -420000, "EMI"), ev("2026-12-13", -50000, "Usual spending", "usual"), ev("2026-12-14", -50000, "Usual spending", "usual")]
    const p = pendingUntil(1000000, "2026-12-12", "2026-12-31", events)
    expect(p.outgoing).toBe(420000)
    expect(p.usual).toBe(100000)
    expect(p.outItems.map((e) => e.label)).toEqual(["EMI"])
    expect(p.projected).toBe(480000)
  })
})
