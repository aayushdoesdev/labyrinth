"use server"

import { eq } from "drizzle-orm"
import { z } from "zod"
import { db, schema as s } from "@/db"
import { unitsLeft } from "@/lib/consumables"
import { todayIST } from "@/lib/dates"
import { run, UserError, zDay, zId, zPaise } from "./shared"

const ruleInput = z
  .object({
    id: zId.optional(),
    name: z.string().trim().min(1, "Give it a name").max(80),
    type: z.enum(["expense", "income"]),
    amount: zPaise,
    accountId: zId,
    categoryId: zId.nullish(),
    frequency: z.enum(["weekly", "monthly", "yearly"]),
    interval: z.number().int().min(1).max(52).default(1),
    startDate: zDay,
    endDate: zDay.nullish(),
    totalInstallments: z.number().int().min(1).max(600).nullish(),
    installmentsPaidBefore: z.number().int().min(0).max(600).default(0),
    note: z.string().trim().max(200).nullish(),
  })
  .refine((r) => !r.endDate || r.endDate >= r.startDate, { message: "The end date is before the first date" })
  .refine((r) => r.totalInstallments == null || r.installmentsPaidBefore < r.totalInstallments, {
    message: "Already-paid installments must be fewer than the total",
  })

export type RuleInput = z.input<typeof ruleInput>

export async function saveRule(input: RuleInput) {
  return run(ruleInput, input, async ({ id, ...r }) => {
    const values = { ...r, categoryId: r.categoryId ?? null, endDate: r.endDate ?? null, totalInstallments: r.totalInstallments ?? null, note: r.note || null }
    if (id) await db.update(s.recurringRules).set(values).where(eq(s.recurringRules.id, id))
    else await db.insert(s.recurringRules).values(values)
  })
}

export async function setRuleActive(input: { id: number; active: boolean }) {
  return run(z.object({ id: zId, active: z.boolean() }), input, async ({ id, active }) => {
    await db.update(s.recurringRules).set({ active }).where(eq(s.recurringRules.id, id))
  })
}

/** Deletes the rule; transactions it created stay in your history. */
export async function deleteRule(id: number) {
  return run(zId, id, async (id) => {
    await db.delete(s.recurringRules).where(eq(s.recurringRules.id, id))
  })
}

const consumableInput = z.object({
  id: zId.optional(),
  name: z.string().trim().min(1, "Give it a name").max(80),
  unit: z.string().trim().min(1).max(20),
  unitsPerPack: z.number().positive("How many in a pack?").max(100000),
  packCost: zPaise,
  unitsPerDay: z.number().positive("How many do you use a day?").max(1000),
  unitsLeft: z.number().min(0).max(100000),
  reorderLeadDays: z.number().int().min(0).max(60).default(3),
  accountId: zId,
  categoryId: zId.nullish(),
  /** When creating: also log the purchase of this pack as an expense today. */
  logPurchase: z.boolean().default(false),
})

export type ConsumableInput = z.input<typeof consumableInput>

export async function saveConsumable(input: ConsumableInput) {
  return run(consumableInput, input, async ({ id, unitsLeft: left, logPurchase, ...c }) => {
    const today = todayIST()
    const values = { ...c, categoryId: c.categoryId ?? null, countedOn: today, unitsLeftAtCount: left }
    if (id) {
      await db.update(s.consumables).set(values).where(eq(s.consumables.id, id))
      return
    }
    const [row] = await db.insert(s.consumables).values(values).returning()
    if (logPurchase) {
      await db.insert(s.transactions).values({
        type: "expense",
        amount: c.packCost,
        accountId: c.accountId,
        categoryId: c.categoryId ?? null,
        date: today,
        note: c.name,
        consumableId: row.id,
      })
    }
  })
}

/** Bought a new pack: log the expense and add a full pack to what's left. */
export async function restockConsumable(input: { id: number; cost?: number; date?: string }) {
  return run(z.object({ id: zId, cost: zPaise.optional(), date: zDay.optional() }), input, async ({ id, cost, date }) => {
    const [c] = await db.select().from(s.consumables).where(eq(s.consumables.id, id))
    if (!c) throw new UserError("That item no longer exists")
    const today = todayIST()
    const left = unitsLeft(c, today)
    await db.insert(s.transactions).values({
      type: "expense",
      amount: cost ?? c.packCost,
      accountId: c.accountId,
      categoryId: c.categoryId,
      date: date ?? today,
      note: c.name,
      consumableId: c.id,
    })
    await db
      .update(s.consumables)
      .set({ countedOn: today, unitsLeftAtCount: Math.round((left + c.unitsPerPack) * 100) / 100, ...(cost ? { packCost: cost } : {}) })
      .where(eq(s.consumables.id, id))
  })
}

/** Correct the count, e.g. you skipped a few days. */
export async function recountConsumable(input: { id: number; unitsLeft: number }) {
  return run(z.object({ id: zId, unitsLeft: z.number().min(0).max(100000) }), input, async ({ id, unitsLeft }) => {
    await db.update(s.consumables).set({ countedOn: todayIST(), unitsLeftAtCount: unitsLeft }).where(eq(s.consumables.id, id))
  })
}

export async function setConsumableActive(input: { id: number; active: boolean }) {
  return run(z.object({ id: zId, active: z.boolean() }), input, async ({ id, active }) => {
    await db.update(s.consumables).set({ active }).where(eq(s.consumables.id, id))
  })
}

export async function deleteConsumable(id: number) {
  return run(zId, id, async (id) => {
    await db.delete(s.consumables).where(eq(s.consumables.id, id))
  })
}
