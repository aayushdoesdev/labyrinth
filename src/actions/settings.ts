"use server"

import { eq, sql } from "drizzle-orm"
import { z } from "zod"
import { db, schema as s } from "@/db"
import { ensureGoalsTable } from "@/db/ensure"
import { run, UserError, zId, zPaise } from "./shared"

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour")

const accountInput = z.object({
  id: zId.optional(),
  name: z.string().trim().min(1, "Give the account a name").max(40),
  kind: z.enum(["bank", "cash", "wallet", "credit"]),
  color: hex,
  openingBalance: z.number().int().min(-1e13).max(1e13),
  includeInMain: z.boolean(),
})
export type AccountInput = z.input<typeof accountInput>

export async function saveAccount(input: AccountInput) {
  return run(accountInput, input, async ({ id, ...a }) => {
    if (id) await db.update(s.accounts).set(a).where(eq(s.accounts.id, id))
    else {
      const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.accounts)
      await db.insert(s.accounts).values({ ...a, sortOrder: n })
    }
  })
}

export async function setAccountArchived(input: { id: number; archived: boolean }) {
  return run(z.object({ id: zId, archived: z.boolean() }), input, async ({ id, archived }) => {
    if (archived) {
      const active = await db.select({ id: s.accounts.id }).from(s.accounts).where(eq(s.accounts.archived, false))
      if (active.length <= 1) throw new UserError("Keep at least one account open")
    }
    await db.update(s.accounts).set({ archived }).where(eq(s.accounts.id, id))
  })
}

const categoryInput = z.object({
  id: zId.optional(),
  name: z.string().trim().min(1, "Give the category a name").max(40),
  kind: z.enum(["expense", "income"]),
  color: hex,
  icon: z.string().max(40).default("tag"),
  monthlyBudget: zPaise.nullish(),
})
export type CategoryInput = z.input<typeof categoryInput>

export async function saveCategory(input: CategoryInput) {
  return run(categoryInput, input, async ({ id, ...c }) => {
    const values = { ...c, monthlyBudget: c.monthlyBudget ?? null }
    if (id) await db.update(s.categories).set(values).where(eq(s.categories.id, id))
    else await db.insert(s.categories).values(values)
  })
}

/** Remove a category. Past transactions keep their amount but lose the label. */
export async function deleteCategory(id: number) {
  return run(zId, id, async (id) => {
    await db.update(s.transactions).set({ categoryId: null }).where(eq(s.transactions.categoryId, id))
    await db.update(s.recurringRules).set({ categoryId: null }).where(eq(s.recurringRules.categoryId, id))
    await db.update(s.consumables).set({ categoryId: null }).where(eq(s.consumables.categoryId, id))
    await ensureGoalsTable()
    await db.update(s.goals).set({ categoryId: null }).where(eq(s.goals.categoryId, id))
    await db.delete(s.categories).where(eq(s.categories.id, id))
  })
}

