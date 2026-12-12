"use server"

import { eq } from "drizzle-orm"
import { z } from "zod"
import { db, schema as s } from "@/db"
import { ensureGoalsTable } from "@/db/ensure"
import { todayIST } from "@/lib/dates"
import { run, UserError, zDay, zId, zPaise } from "./shared"

const goalInput = z
  .object({
    id: zId.optional(),
    name: z.string().trim().min(1, "Give the goal a name").max(80),
    target: zPaise,
    targetDate: zDay,
    saved: z.number().int().min(0, "Saved can't be below ₹0").max(1e13),
    accountId: zId,
    categoryId: zId.nullish(),
  })
  .refine((g) => g.saved <= g.target, { message: "Saved can't be more than the target" })

export type GoalInput = z.input<typeof goalInput>

export async function saveGoal(input: GoalInput) {
  return run(goalInput, input, async ({ id, ...g }) => {
    await ensureGoalsTable()
    const values = { ...g, categoryId: g.categoryId ?? null }
    if (id) await db.update(s.goals).set(values).where(eq(s.goals.id, id))
    else await db.insert(s.goals).values(values)
  })
}

/** Put money aside for a goal (or take some back with a negative amount). */
export async function addToGoal(input: { id: number; amount: number }) {
  const schema = z.object({ id: zId, amount: z.number().int().refine((n) => n !== 0, "Enter an amount").refine((n) => Math.abs(n) <= 1e13) })
  return run(schema, input, async ({ id, amount }) => {
    await ensureGoalsTable()
    const [goal] = await db.select().from(s.goals).where(eq(s.goals.id, id))
    if (!goal) throw new UserError("That goal no longer exists")
    const saved = Math.min(goal.target, Math.max(0, goal.saved + amount))
    await db.update(s.goals).set({ saved }).where(eq(s.goals.id, id))
    return saved
  })
}

/** You bought it: log the expense (today, at the price you paid) and close the goal. */
export async function completeGoal(input: { id: number; amount?: number }) {
  return run(z.object({ id: zId, amount: zPaise.optional() }), input, async ({ id, amount }) => {
    await ensureGoalsTable()
    const [goal] = await db.select().from(s.goals).where(eq(s.goals.id, id))
    if (!goal) throw new UserError("That goal no longer exists")
    if (goal.done) throw new UserError("That goal is already done")
    await db.insert(s.transactions).values({
      type: "expense",
      amount: amount ?? goal.target,
      accountId: goal.accountId,
      categoryId: goal.categoryId,
      date: todayIST(),
      note: goal.name,
    })
    await db.update(s.goals).set({ done: true, saved: goal.target }).where(eq(s.goals.id, id))
  })
}

export async function deleteGoal(id: number) {
  return run(zId, id, async (id) => {
    await ensureGoalsTable()
    await db.delete(s.goals).where(eq(s.goals.id, id))
  })
}
