import { jwtVerify, SignJWT } from "jose"

/** Shared by the proxy and server code. No Node-only or Next-only imports here. */
export const SESSION_COOKIE = "pb_session"
export const SESSION_DAYS = 30

function secret() {
  const s = process.env.SESSION_SECRET
  if (!s || s.length < 16) throw new Error("SESSION_SECRET must be set to a long random string.")
  return new TextEncoder().encode(s)
}

export async function signSessionToken(): Promise<string> {
  return new SignJWT({ sub: "owner" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret())
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] })
    return payload.sub === "owner"
  } catch {
    return false
  }
}
