import { describe, expect, it } from "vitest"
import { consumableStatus, projectedRestocks, type ConsumableInput } from "./consumables"

// 1 kg protein: 27 scoops for ₹2,700, one scoop a day.
const protein: ConsumableInput = {
  unitsPerPack: 27,
  packCost: 270000,
  unitsPerDay: 1,
  countedOn: "2026-12-01",
  unitsLeftAtCount: 27,
  reorderLeadDays: 3,
}

describe("consumables", () => {
  it("works out per-scoop, daily and monthly cost", () => {
    const s = consumableStatus(protein, "2026-12-01")
    expect(s.perUnit).toBe(10000) // ₹100 a scoop
    expect(s.perDay).toBe(10000)
    expect(Math.round(s.perMonth)).toBe(304167) // ≈ ₹3,042 a month
  })

  it("tracks what's left and when it runs out", () => {
    const s = consumableStatus(protein, "2026-12-19")
    expect(s.unitsLeft).toBe(9)
    expect(s.runOut).toBe("2026-12-28")
    expect(s.buyOn).toBe("2026-12-25")
    expect(s.daysLeft).toBe(9)
    expect(s.level).toBe("ok")
    expect(consumableStatus(protein, "2026-12-24").level).toBe("soon")
    expect(consumableStatus(protein, "2026-12-30").level).toBe("out")
  })

  it("projects restocks every pack-length after the next purchase", () => {
    const r = projectedRestocks(protein, "2026-12-11", "2027-02-28")
    expect(r.map((x) => x.date)).toEqual(["2026-12-25", "2027-01-21", "2027-02-17"])
    expect(r.every((x) => x.amount === 270000)).toBe(true)
  })

  it("handles a part-week habit", () => {
    const fiveDays = { ...protein, unitsPerDay: 5 / 7 }
    expect(Math.round(consumableStatus(fiveDays, "2026-12-01").daysPerPack)).toBe(38)
  })
})
