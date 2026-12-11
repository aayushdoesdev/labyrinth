import { neon } from "@neondatabase/serverless"
import { drizzle } from "drizzle-orm/neon-http"
import * as schema from "./schema"

/**
 * Neon in every real environment. For offline local work you can set
 * DATABASE_URL="pglite:./.pglite" to use an embedded Postgres file instead.
 */
export function createDb(url = process.env.DATABASE_URL) {
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and paste your Neon connection string.")
  }
  if (url.includes("ep-xxxx") || url.includes("user:password@")) {
    throw new Error("DATABASE_URL is still the example value. Paste your Neon connection string into .env.local and restart the dev server.")
  }
  if (url.startsWith("pglite:")) {
    if (process.env.NODE_ENV === "production" && !process.env.ALLOW_PGLITE) {
      throw new Error("pglite is for local development only. Use your Neon URL in production.")
    }
    // Loaded lazily so the Neon path never pulls in the WASM build.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PGlite } = require("@electric-sql/pglite") as typeof import("@electric-sql/pglite")
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { drizzle: drizzlePglite } = require("drizzle-orm/pglite") as typeof import("drizzle-orm/pglite")
    return drizzlePglite(new PGlite(url.slice("pglite:".length)), { schema, casing: "snake_case" }) as unknown as NeonDb
  }
  return drizzle(neon(url), { schema, casing: "snake_case" })
}

type NeonDb = ReturnType<typeof drizzle<typeof schema>>
