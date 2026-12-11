/** All amounts in the app are integer paise. ₹1 = 100 paise. */

export function toPaise(rupees: number | string): number {
  const n = typeof rupees === "string" ? Number(rupees.replace(/[,\s₹]/g, "")) : rupees
  if (!Number.isFinite(n)) return NaN
  return Math.round(n * 100)
}

export function toRupees(paise: number): number {
  return paise / 100
}

const whole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 })
const exact = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

type FormatOptions = {
  /** Prefix + for positive values (− is always shown for negatives). */
  sign?: boolean
  /** Always show paise, even when they are zero. */
  paise?: boolean
  /** Leave out the ₹ symbol. */
  bare?: boolean
}

/** ₹1,42,380 — Indian digit grouping. Paise shown only when non-zero (or forced). */
export function formatINR(paise: number, opts: FormatOptions = {}): string {
  const abs = Math.abs(paise)
  const fmt = opts.paise || abs % 100 !== 0 ? exact : whole
  const body = fmt.format(abs / 100)
  const symbol = opts.bare ? "" : "₹"
  const sign = paise < 0 ? "−" : opts.sign && paise > 0 ? "+" : ""
  return `${sign}${symbol}${body}`
}

/** ₹1.4L, ₹2.35Cr, ₹12.5K — for chart axes and tight spaces. */
export function formatCompactINR(paise: number, opts: { sign?: boolean } = {}): string {
  const rupees = Math.abs(paise) / 100
  const sign = paise < 0 ? "−" : opts.sign && paise > 0 ? "+" : ""
  const trim = (n: number, digits: number) => Number(n.toFixed(digits)).toString()
  let body: string
  if (rupees >= 1_00_00_000) body = `${trim(rupees / 1_00_00_000, 2)}Cr`
  else if (rupees >= 1_00_000) body = `${trim(rupees / 1_00_000, 2)}L`
  else if (rupees >= 1_000) body = `${trim(rupees / 1_000, 1)}K`
  else body = trim(rupees, 0)
  return `${sign}₹${body}`
}

/** Split a formatted amount so the paise can be typeset smaller than the rupees. */
export function splitINR(paise: number): { sign: string; rupees: string; fraction: string } {
  const abs = Math.abs(paise)
  return {
    sign: paise < 0 ? "−" : "",
    rupees: whole.format(Math.floor(abs / 100)),
    fraction: String(abs % 100).padStart(2, "0"),
  }
}
