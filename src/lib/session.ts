import "server-only"
import { scrypt as scryptCb, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { SESSION_COOKIE, SESSION_DAYS, verifySessionToken, signSessionToken } from "./session-token"

const scrypt = promisify(scryptCb) as (pin: string, salt: Buffer, len: number) => Promise<Buffer>

export async function verifyPin(pin: string): Promise<boolean> {
  const stored = process.env.APP_PIN_HASH
  if (!stored || !stored.includes(".")) {
    throw new Error("APP_PIN_HASH is not set. Run `npm run hash-pin -- <your pin>` and put the result in .env.local.")
  }
  const [saltB64, hashB64] = stored.split(".")
  const expected = Buffer.from(hashB64, "base64url")
  const actual = await scrypt(pin, Buffer.from(saltB64, "base64url"), expected.length)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

export async function startSession() {
  const token = await signSessionToken()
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

export async function hasSession(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  return verifySessionToken(token)
}

/**
 * Call at the top of every data read and every server action.
 * Reading the cookie also marks the work as request-time, so it is never
 * prerendered or cached across requests.
 */
export async function requireSession(): Promise<void> {
  if (!(await hasSession())) redirect("/login")
}
