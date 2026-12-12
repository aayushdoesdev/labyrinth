import "server-only"
import { sql } from "drizzle-orm"
import { db } from "./index"

const g = globalThis as unknown as { __labyrinthGoalsReady?: Promise<void> }

/**
 * Create the goals table if it isn't there yet, once per process. This lets the
 * goals feature work on an existing database without running a migration first.
 * Matches drizzle/0001_goals.sql.
 */
export function ensureGoalsTable(): Promise<void> {
  g.__labyrinthGoalsReady ??= db
    .execute(
      sql`CREATE TABLE IF NOT EXISTS "goals" (
        "id" serial PRIMARY KEY NOT NULL,
        "name" text NOT NULL,
        "target" bigint NOT NULL,
        "target_date" date NOT NULL,
        "saved" bigint DEFAULT 0 NOT NULL,
        "account_id" integer NOT NULL REFERENCES "public"."accounts"("id"),
        "category_id" integer REFERENCES "public"."categories"("id"),
        "done" boolean DEFAULT false NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL
      )`
    )
    .then(() => undefined)
    .catch((err) => {
      g.__labyrinthGoalsReady = undefined
      throw err
    })
  return g.__labyrinthGoalsReady
}
