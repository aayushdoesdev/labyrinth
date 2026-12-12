import "server-only"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { isDay } from "@/lib/dates"
import { requireSession } from "@/lib/session"
import { invalidateShared } from "@/lib/shared-cache"

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string }

export const zDay = z.string().refine(isDay, "Pick a valid date")
export const zPaise = z.number().int("Amount must be in whole paise").positive("Enter an amount above ₹0").max(1e13, "That amount is too large")
export const zId = z.number().int().positive()

/**
 * Wrap every action: check the session, validate input, run, refresh the UI.
 * Errors become a readable message instead of a crash.
 */
export async function run<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  fn: (data: z.infer<S>) => Promise<T>
): Promise<ActionResult<T>> {
  // The demo account shows sample data held in memory: there is nothing to save to.
  if ((await requireSession()) === "demo") return { ok: false, error: "This is the demo, so changes aren't saved." }
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form and try again" }
  try {
    const data = await fn(parsed.data).finally(invalidateShared)
    revalidatePath("/", "layout")
    return { ok: true, data }
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message }
    console.error(err)
    return { ok: false, error: "Couldn't save that. Check your connection and try again." }
  }
}

/** An error whose message is safe and useful to show the user. */
export class UserError extends Error {}
