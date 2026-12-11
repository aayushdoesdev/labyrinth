import { describe, expect, it } from "vitest"
import { addMonths, daysBetween, monthEnd, todayIST, weekdayMon0 } from "./dates"

describe("dates", () => {
  it("uses India time for today", () => {
    // 20:00 UTC on 10 Dec is 01:30 on 11 Dec in India
    expect(todayIST(new Date("2026-12-10T20:00:00Z"))).toBe("2026-12-11")
  })

  it("clamps month-end and keeps the anchor day", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28")
    expect(addMonths("2026-01-31", 2)).toBe("2026-03-31")
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29")
    expect(addMonths("2026-11-15", 3)).toBe("2027-02-15")
  })

  it("counts days and month ends", () => {
    expect(daysBetween("2026-12-11", "2027-01-01")).toBe(21)
    expect(monthEnd("2026-02-10")).toBe("2026-02-28")
    expect(weekdayMon0("2026-12-14")).toBe(0) // a Monday
  })
})
