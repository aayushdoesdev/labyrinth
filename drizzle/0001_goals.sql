-- Written to be safe to run more than once: the app also creates this table on
-- first use (src/db/ensure.ts), so `npm run db:migrate` is optional for it.
CREATE TABLE IF NOT EXISTS "goals" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"target" bigint NOT NULL,
	"target_date" date NOT NULL,
	"saved" bigint DEFAULT 0 NOT NULL,
	"account_id" integer NOT NULL REFERENCES "public"."accounts"("id"),
	"category_id" integer REFERENCES "public"."categories"("id"),
	"done" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
