import {
  bigint,
  boolean,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

/** Money is always stored as integer paise (₹1 = 100). */
const paise = (name: string) => bigint(name, { mode: "number" })
/** Calendar dates are stored as plain `YYYY-MM-DD` strings (no timezone drift). */
const day = (name: string) => date(name, { mode: "string" })

export const accountKind = pgEnum("account_kind", ["bank", "cash", "wallet", "credit"])
export const categoryKind = pgEnum("category_kind", ["expense", "income"])
export const txnType = pgEnum("txn_type", ["expense", "income", "transfer"])
export const txnStatus = pgEnum("txn_status", ["posted", "planned"])
export const frequency = pgEnum("frequency", ["weekly", "monthly", "yearly"])

export const accounts = pgTable("accounts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  kind: accountKind("kind").notNull().default("bank"),
  color: text("color").notNull().default("#C8F25A"),
  openingBalance: paise("opening_balance").notNull().default(0),
  includeInMain: boolean("include_in_main").notNull().default(true),
  archived: boolean("archived").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  kind: categoryKind("kind").notNull(),
  color: text("color").notNull(),
  icon: text("icon").notNull().default("tag"),
  monthlyBudget: paise("monthly_budget"),
  archived: boolean("archived").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
})

export const recurringRules = pgTable("recurring_rules", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: categoryKind("type").notNull(),
  amount: paise("amount").notNull(),
  accountId: integer("account_id")
    .notNull()
    .references(() => accounts.id),
  categoryId: integer("category_id").references(() => categories.id),
  frequency: frequency("frequency").notNull().default("monthly"),
  interval: integer("interval").notNull().default(1),
  startDate: day("start_date").notNull(),
  endDate: day("end_date"),
  /** For EMIs: total number of installments. Null = runs until endDate / forever. */
  totalInstallments: integer("total_installments"),
  /** Installments already paid before this rule was added to the app. */
  installmentsPaidBefore: integer("installments_paid_before").notNull().default(0),
  active: boolean("active").notNull().default(true),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const consumables = pgTable("consumables", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  unit: text("unit").notNull().default("serving"),
  unitsPerPack: numeric("units_per_pack", { mode: "number" }).notNull(),
  packCost: paise("pack_cost").notNull(),
  /** Average units used per day, e.g. 1 scoop/day, or 0.71 for 5 days a week. */
  unitsPerDay: numeric("units_per_day", { mode: "number" }).notNull(),
  /** The day the "units left" snapshot was taken (pack opened / last adjusted). */
  countedOn: day("counted_on").notNull(),
  unitsLeftAtCount: numeric("units_left_at_count", { mode: "number" }).notNull(),
  reorderLeadDays: integer("reorder_lead_days").notNull().default(3),
  accountId: integer("account_id")
    .notNull()
    .references(() => accounts.id),
  categoryId: integer("category_id").references(() => categories.id),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const transactions = pgTable(
  "transactions",
  {
    id: serial("id").primaryKey(),
    type: txnType("type").notNull(),
    status: txnStatus("status").notNull().default("posted"),
    amount: paise("amount").notNull(),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id),
    toAccountId: integer("to_account_id").references(() => accounts.id),
    categoryId: integer("category_id").references(() => categories.id),
    note: text("note"),
    date: day("date").notNull(),
    recurringRuleId: integer("recurring_rule_id").references(() => recurringRules.id, { onDelete: "set null" }),
    occurrenceDate: day("occurrence_date"),
    consumableId: integer("consumable_id").references(() => consumables.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("transactions_date_idx").on(t.date),
    index("transactions_account_idx").on(t.accountId),
    uniqueIndex("transactions_occurrence_uq").on(t.recurringRuleId, t.occurrenceDate),
  ]
)

export const recurringSkips = pgTable(
  "recurring_skips",
  {
    id: serial("id").primaryKey(),
    ruleId: integer("rule_id")
      .notNull()
      .references(() => recurringRules.id, { onDelete: "cascade" }),
    occurrenceDate: day("occurrence_date").notNull(),
  },
  (t) => [uniqueIndex("recurring_skips_uq").on(t.ruleId, t.occurrenceDate)]
)

/** Something you're saving up for: a target amount by a date. The purchase shows in the forecast on that date. */
export const goals = pgTable("goals", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  target: paise("target").notNull(),
  targetDate: day("target_date").notNull(),
  /** Money already put aside for it (it stays in your balance, earmarked). */
  saved: paise("saved").notNull().default(0),
  accountId: integer("account_id")
    .notNull()
    .references(() => accounts.id),
  categoryId: integer("category_id").references(() => categories.id),
  done: boolean("done").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export type Account = typeof accounts.$inferSelect
export type Category = typeof categories.$inferSelect
export type Transaction = typeof transactions.$inferSelect
export type RecurringRule = typeof recurringRules.$inferSelect
export type RecurringSkip = typeof recurringSkips.$inferSelect
export type Consumable = typeof consumables.$inferSelect
export type Goal = typeof goals.$inferSelect
