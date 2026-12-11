"use server"

import { and, eq } from "drizzle-orm"
import { z } from "zod"
import { db, schema as s } from "@/db"
import { todayIST } from "@/lib/dates"
import { run, UserError, zDay, zId, zPaise } from "./shared"

const txnInput = z
  .object({
    id: zId.optional(),
    type: z.enum(["expense", "income", "transfer"]),
    status: z.enum(["posted", "planned"]).default("posted"),
    amount: zPaise,
    accountId: zId,
    toAccountId: zId.nullish(),
    categoryId: zId.nullish(),
    note: z.string().trim().max(200).nullish(),
    date: zDay,
  })
  .refine((t) => t.type !== "transfer" || (t.toAccountId && t.toAccountId !== t.accountId), {
    message: "Pick two different accounts for a transfer",
  })

export type TxnInput = z.input<typeof txnInput>

export async function saveTransaction(input: TxnInput) {
  return run(txnInput, input, async ({ id, ...t }) => {
    const values = {
      ...t,
      toAccountId: t.type === "transfer" ? t.toAccountId : null,
      categoryId: t.type === "transfer" ? null : (t.categoryId ?? null),
      note: t.note || null,
    }
    if (id) {
      await db.update(s.transactions).set(values).where(eq(s.transactions.id, id))
      return id
    }
    const [row] = await db.insert(s.transactions).values(values).returning({ id: s.transactions.id })
    return row.id
  })
}

export async function deleteTransaction(id: number) {
  return run(zId, id, async (id) => {
    await db.delete(s.transactions).where(eq(s.transactions.id, id))
  })
}

/** A planned item happened: post it (on today, unless a date is given). */
export async function markPlannedDone(input: { id: number; date?: string; amount?: number }) {
  return run(z.object({ id: zId, date: zDay.optional(), amount: zPaise.optional() }), input, async ({ id, date, amount }) => {
    await db
      .update(s.transactions)
      .set({ status: "posted", date: date ?? todayIST(), ...(amount ? { amount } : {}) })
      .where(and(eq(s.transactions.id, id), eq(s.transactions.status, "planned")))
  })
}

/** Record a recurring occurrence as paid / received. */
export async function confirmOccurrence(input: { ruleId: number; occurrenceDate: string; amount?: number; date?: string }) {
  const schema = z.object({ ruleId: zId, occurrenceDate: zDay, amount: zPaise.optional(), date: zDay.optional() })
  return run(schema, input, async ({ ruleId, occurrenceDate, amount, date }) => {
    const [rule] = await db.select().from(s.recurringRules).where(eq(s.recurringRules.id, ruleId))
    if (!rule) throw new UserError("That recurring item no longer exists")
    const today = todayIST()
    await db
      .insert(s.transactions)
      .values({
        type: rule.type,
        amount: amount ?? rule.amount,
        accountId: rule.accountId,
        categoryId: rule.categoryId,
        note: rule.name,
        // Paying early or late? Record the day it actually happened.
        date: date ?? (occurrenceDate > today ? today : occurrenceDate),
        recurringRuleId: rule.id,
        occurrenceDate,
      })
      .onConflictDoNothing()
  })
}

export async function skipOccurrence(input: { ruleId: number; occurrenceDate: string }) {
  return run(z.object({ ruleId: zId, occurrenceDate: zDay }), input, async ({ ruleId, occurrenceDate }) => {
    await db.insert(s.recurringSkips).values({ ruleId, occurrenceDate }).onConflictDoNothing()
  })
}
