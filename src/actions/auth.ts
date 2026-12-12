"use server"

import { redirect } from "next/navigation"
import { endSession, roleForPin, startSession } from "@/lib/session"

export type LoginState = { error?: string }

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const pin = String(formData.get("pin") ?? "")
  const next = String(formData.get("next") ?? "/")
  if (!/^\d{4,8}$/.test(pin)) return { error: "Enter your 4–8 digit PIN" }
  const role = await roleForPin(pin)
  if (!role) {
    // Slow down guessing.
    await new Promise((r) => setTimeout(r, 800))
    return { error: "That PIN didn't match. Try again." }
  }
  await startSession(role)
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/")
}

export async function logout() {
  await endSession()
  redirect("/login")
}
