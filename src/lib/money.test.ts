import { describe, expect, it } from "vitest"
import { formatCompactINR, formatINR, toPaise } from "./money"

describe("money", () => {
  it("converts rupees to integer paise without float drift", () => {
    expect(toPaise(0.1 + 0.2)).toBe(30)
    expect(toPaise("1,42,380.50")).toBe(14238050)
    expect(toPaise("₹ 99")).toBe(9900)
    expect(Number.isNaN(toPaise("abc"))).toBe(true)
  })

  it("formats with Indian grouping and shows paise only when needed", () => {
    expect(formatINR(14238000)).toBe("₹1,42,380")
    expect(formatINR(14238050)).toBe("₹1,42,380.50")
    expect(formatINR(-420000)).toBe("−₹4,200")
    expect(formatINR(5800000, { sign: true })).toBe("+₹58,000")
  })

  it("formats compact amounts in K / L / Cr", () => {
    expect(formatCompactINR(14238000)).toBe("₹1.42L")
    expect(formatCompactINR(1250000)).toBe("₹12.5K")
    expect(formatCompactINR(2_35_00_000_00)).toBe("₹2.35Cr")
    expect(formatCompactINR(50000)).toBe("₹500")
  })
})
