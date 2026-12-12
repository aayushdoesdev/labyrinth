import "server-only"
import { scrypt as scryptCb, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { SESSION_COOKIE, SESSION_DAYS, verifySessionToken, signSessionToken, type SessionRole } from "./session-token"

const scrypt = promisify(scryptCb) as (pin: string, salt: Buffer, len: number) => Promise<Buffer>

async function matchesHash(pin: string, stored: string): Promise<boolean> {
  const [saltB64, hashB64] = stored.split(".")
  const expected = Buffer.from(hashB64, "base64url")
  const actual = await scrypt(pin, Buffer.from(saltB64, "base64url"), expected.length)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

/** The demo account is on when DEMO_PIN_HASH is set. */
export function demoEnabled(): boolean {
  return Boolean(process.env.DEMO_PIN_HASH?.includes("."))
}

/** Which account a PIN opens: yours (APP_PIN_HASH), the demo (DEMO_PIN_HASH), or none. */
export async function roleForPin(pin: string): Promise<SessionRole | null> {
  const stored = process.env.APP_PIN_HASH
  if (!stored || !stored.includes(".")) {
    throw new Error("APP_PIN_HASH is not set. Run `npm run hash-pin -- <your pin>` and put the result in .env.local.")
  }
  if (await matchesHash(pin, stored)) return "owner"
  const demo = process.env.DEMO_PIN_HASH
  if (demoEnabled() && (await matchesHash(pin, demo!))) return "demo"
  return null
}

export async function startSession(role: SessionRole) {
  const token = await signSessionToken(role)
  ;(await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  })
}

export async function endSession() {
  ;(await cookies()).delete(SESSION_COOKIE)
}

/**
 * The signed-in role, or null. A demo session stops working as soon as
 * DEMO_PIN_HASH is removed.
 */
export async function getSessionRole(): Promise<SessionRole | null> {
  const role = await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value)
  if (role === "demo" && !demoEnabled()) return null
  return role
}

export async function hasSession(): Promise<boolean> {
  return (await getSessionRole()) !== null
}

/**
 * Call at the top of every data read and every server action.
 * Reading the cookie also marks the work as request-time, so it is never
 * prerendered or cached across requests.
 */
export async function requireSession(): Promise<SessionRole> {
  const role = await getSessionRole()
  if (!role) redirect("/login")
  return role
}

