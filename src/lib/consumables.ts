import { addDays, daysBetween, maxDay, type Day } from "./dates"

/**
 * Things you buy in packs and use up at a steady rate: protein (27 scoops),
 * coffee beans, a gas cylinder. We know the pack price and how fast you use it,
 * so we can tell you what each use costs and when you'll need to buy again.
 */
export type ConsumableInput = {
  unitsPerPack: number
  packCost: number // paise
  unitsPerDay: number
  countedOn: Day
  unitsLeftAtCount: number
  reorderLeadDays: number
}

export function costPerUnit(c: Pick<ConsumableInput, "packCost" | "unitsPerPack">): number {
  return c.unitsPerPack > 0 ? c.packCost / c.unitsPerPack : 0
}

export function dailyCost(c: Pick<ConsumableInput, "packCost" | "unitsPerPack" | "unitsPerDay">): number {
  return costPerUnit(c) * c.unitsPerDay
}

export function monthlyCost(c: Pick<ConsumableInput, "packCost" | "unitsPerPack" | "unitsPerDay">): number {
  return dailyCost(c) * (365 / 12)
}

/** How many days one full pack lasts. */
export function daysPerPack(c: Pick<ConsumableInput, "unitsPerPack" | "unitsPerDay">): number {
  return c.unitsPerDay > 0 ? c.unitsPerPack / c.unitsPerDay : Infinity
}

export function unitsLeft(c: ConsumableInput, today: Day): number {
  const used = Math.max(0, daysBetween(c.countedOn, today)) * c.unitsPerDay
  return Math.max(0, c.unitsLeftAtCount - used)
}

/** The first day you will have nothing left. */
export function runOutDate(c: ConsumableInput): Day | null {
  if (c.unitsPerDay <= 0) return null
  return addDays(c.countedOn, Math.floor(c.unitsLeftAtCount / c.unitsPerDay))
}

/** When to buy the next pack: a few days before running out, never in the past. */
export function nextPurchaseDate(c: ConsumableInput, today: Day): Day | null {
  const out = runOutDate(c)
  if (!out) return null
  return maxDay(addDays(out, -c.reorderLeadDays), today)
}

export type Restock = { date: Day; amount: number }

/** Projected pack purchases in [from, to], for the forecast. */
export function projectedRestocks(c: ConsumableInput, today: Day, to: Day): Restock[] {
  const first = nextPurchaseDate(c, today)
  if (!first) return []
  const every = Math.max(1, Math.round(daysPerPack(c)))
  const out: Restock[] = []
  for (let d = first; d <= to && out.length < 400; d = addDays(d, every)) {
    out.push({ date: d, amount: c.packCost })
  }
  return out
}

export function consumableStatus(c: ConsumableInput, today: Day) {
  const left = unitsLeft(c, today)
  const runOut = runOutDate(c)
  const buyOn = nextPurchaseDate(c, today)
  const daysLeft = runOut ? Math.max(0, daysBetween(today, runOut)) : null
  const level: "ok" | "soon" | "out" =
    left <= 0 ? "out" : daysLeft != null && daysLeft <= c.reorderLeadDays + 2 ? "soon" : "ok"
  return {
    unitsLeft: left,
    fractionLeft: c.unitsPerPack > 0 ? Math.min(1, left / c.unitsPerPack) : 0,
    runOut,
    buyOn,
    daysLeft,
    level,
    perUnit: costPerUnit(c),
    perDay: dailyCost(c),
    perMonth: monthlyCost(c),
    daysPerPack: daysPerPack(c),
  }
}
