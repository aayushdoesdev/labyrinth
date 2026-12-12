import { jwtVerify, SignJWT } from "jose"

/** Shared by the proxy and server code. No Node-only or Next-only imports here. */
export const SESSION_COOKIE = "pb_session"
export const SESSION_DAYS = 30

function secret() {
  const s = process.env.SESSION_SECRET
  if (!s || s.length < 16) throw new Error("SESSION_SECRET must be set to a long random string.")
  return new TextEncoder().encode(s)
}

export type SessionRole = "owner" | "demo"

export async function signSessionToken(role: SessionRole = "owner"): Promise<string> {
  return new SignJWT({ sub: role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret())
}

/** The role a valid session token belongs to, or null if it isn't valid. */
export async function verifySessionToken(token: string | undefined): Promise<SessionRole | null> {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] })
    return payload.sub === "owner" || payload.sub === "demo" ? payload.sub : null
  } catch {
    return null
  }
}
