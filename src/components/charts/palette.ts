/**
 * Chart marks, validated with the dataviz palette checker against the dark
 * surface #1A1915 (lightness band, chroma floor, colour-blind separation,
 * contrast all pass). UI accents (--credit / --debit) are brighter because
 * they are used for text; chart fills use these in-band steps instead.
 *
 *   in       #92AC00  oklch(0.70 0.17 120)
 *   out      #C53829  oklch(0.55 0.18 30)
 *   neutral  #3590BF  oklch(0.62 0.11 235)
 *
 * deutan ΔE in↔out = 14.5 (target ≥ 8).
 */
export const CHART = {
  in: "#92AC00",
  out: "#C53829",
  neutral: "#3590BF",
  /** Single-series lines (projected balance) use the text ink. */
  ink: "#ECE6D8",
  /** Comparison / baseline series (e.g. last month). */
  baseline: "#6B665A",
} as const
