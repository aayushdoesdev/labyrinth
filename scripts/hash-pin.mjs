// Usage: npm run hash-pin -- 482913
// Prints a value for APP_PIN_HASH. The PIN itself is never stored.
import { randomBytes, scryptSync } from "node:crypto"

const pin = process.argv[2]
if (!pin || !/^\d{4,8}$/.test(pin)) {
  console.error("Give a 4–8 digit PIN: npm run hash-pin -- 482913")
  process.exit(1)
}
const salt = randomBytes(16)
const hash = scryptSync(pin, salt, 32)
// "." separator: Next.js expands "$" inside .env values, so avoid it.
console.log(`${salt.toString("base64url")}.${hash.toString("base64url")}`)
