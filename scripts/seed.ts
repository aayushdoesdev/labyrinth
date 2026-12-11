/**
 * npm run seed            → default accounts + categories (safe to re-run; skips if present)
 * npm run seed -- --demo  → also adds ~4 months of sample history, recurring items and protein
 * npm run seed -- --reset → wipes every table first (asks nothing; be sure)
 * npm run seed -- --migrate → apply migrations first (only needed for a local pglite database)
 */
import { sql } from "drizzle-orm"
import { createDb } from "../src/db/client"
import * as s from "../src/db/schema"
import { addDays, addMonths, monthStart, todayIST } from "../src/lib/dates"

const db = createDb()
const args = new Set(process.argv.slice(2))

const expenseCategories = [
  ["Food", "#FF9F6E", "fork-knife"],
  ["Groceries", "#9BD97A", "basket"],
  ["Transport", "#7CC4F0", "bus"],
  ["Rent", "#C9A2F5", "house"],
  ["Bills", "#F2C14B", "lightning"],
  ["Subscriptions", "#F07BB8", "repeat"],
  ["EMI", "#E8735C", "bank"],
  ["Health & fitness", "#5FD4B4", "heartbeat"],
  ["Shopping", "#F5A3C7", "bag"],
  ["Fun", "#FFD166", "confetti"],
  ["Other", "#A39E90", "dots"],
] as const

const incomeCategories = [
  ["Salary", "#C8F25A", "briefcase"],
  ["Freelance", "#8FE0A8", "laptop"],
  ["Refund", "#8FD3F0", "arrow-u-up-left"],
  ["Other income", "#CFCAB8", "coins"],
] as const

async function main() {
  if (args.has("--migrate") && process.env.DATABASE_URL?.startsWith("pglite:")) {
    const { migrate } = await import("drizzle-orm/pglite/migrator")
    await migrate(db as never, { migrationsFolder: "./drizzle" })
    console.log("Applied migrations to the local pglite database.")
  }
  if (args.has("--reset")) {
    await db.execute(
      sql`TRUNCATE transactions, recurring_skips, recurring_rules, consumables, categories, accounts RESTART IDENTITY CASCADE`
    )
    console.log("Wiped all tables.")
  }

  const existing = await db.select().from(s.accounts).limit(1)
  if (existing.length === 0) {
    await db.insert(s.accounts).values([
      { name: "Main", kind: "bank", color: "#C8F25A", openingBalance: 0, includeInMain: true, sortOrder: 0 },
      { name: "Cash", kind: "cash", color: "#F2B84B", openingBalance: 0, includeInMain: true, sortOrder: 1 },
    ])
    await db.insert(s.categories).values([
      ...expenseCategories.map(([name, color, icon], i) => ({ name, color, icon, kind: "expense" as const, sortOrder: i })),
      ...incomeCategories.map(([name, color, icon], i) => ({ name, color, icon, kind: "income" as const, sortOrder: i })),
    ])
    console.log("Added Main + Cash accounts and default categories.")
  } else {
    console.log("Accounts already exist, skipping defaults.")
  }

  if (args.has("--demo")) await demo()
}

async function demo() {
  const accounts = await db.select().from(s.accounts)
  const cats = await db.select().from(s.categories)
  const acc = (name: string) => accounts.find((a) => a.name === name)!.id
  const cat = (name: string) => cats.find((c) => c.name === name)!.id
  const today = todayIST()
  const start = addMonths(monthStart(today), -4)

  await db.update(s.accounts).set({ openingBalance: 8500000 }).where(sql`name = 'Main'`)
  await db.update(s.accounts).set({ openingBalance: 300000 }).where(sql`name = 'Cash'`)
  await db.update(s.categories).set({ monthlyBudget: 800000 }).where(sql`name = 'Food'`)
  await db.update(s.categories).set({ monthlyBudget: 500000 }).where(sql`name = 'Groceries'`)
  await db.update(s.categories).set({ monthlyBudget: 400000 }).where(sql`name = 'Shopping'`)

  const [salary, rent, claude, emi, gym] = await db
    .insert(s.recurringRules)
    .values([
      { name: "Salary", type: "income", amount: 9500000, accountId: acc("Main"), categoryId: cat("Salary"), startDate: addDays(start, 0) },
      { name: "Rent", type: "expense", amount: 2200000, accountId: acc("Main"), categoryId: cat("Rent"), startDate: addDays(start, 4) },
      { name: "Claude Pro", type: "expense", amount: 199900, accountId: acc("Main"), categoryId: cat("Subscriptions"), startDate: addDays(start, 17) },
      { name: "Bike EMI", type: "expense", amount: 420000, accountId: acc("Main"), categoryId: cat("EMI"), startDate: addDays(start, 13), totalInstallments: 24, installmentsPaidBefore: 6 },
      { name: "Gym", type: "expense", amount: 1500000, accountId: acc("Main"), categoryId: cat("Health & fitness"), startDate: addDays(start, 9), frequency: "yearly" },
    ])
    .returning()

  // Mark every past occurrence (before today) of each rule as paid.
  const txns: (typeof s.transactions.$inferInsert)[] = []
  for (const rule of [salary, rent, claude, emi, gym]) {
    let n = 0
    for (let d = rule.startDate; d < today; d = rule.frequency === "yearly" ? addMonths(rule.startDate, 12 * ++n) : addMonths(rule.startDate, ++n)) {
      txns.push({
        type: rule.type,
        amount: rule.amount,
        accountId: rule.accountId,
        categoryId: rule.categoryId,
        date: d,
        recurringRuleId: rule.id,
        occurrenceDate: d,
        note: rule.name,
      })
    }
  }

  // Everyday spending with a bit of rhythm (weekends cost more).
  const rand = mulberry32(42)
  const everyday: [string, string, number, number, string[]][] = [
    ["Food", "Main", 18000, 65000, ["Swiggy", "Zomato", "Lunch", "Chai & samosa", "Dinner out"]],
    ["Groceries", "Main", 40000, 180000, ["Blinkit", "Zepto", "Big Basket", "Sabzi"]],
    ["Transport", "Cash", 3000, 25000, ["Auto", "Metro card", "Rapido", "Petrol"]],
    ["Shopping", "Main", 50000, 350000, ["Amazon", "Myntra", "Decathlon"]],
    ["Fun", "Main", 20000, 150000, ["Movie", "Bowling", "Concert"]],
    ["Bills", "Main", 49900, 120000, ["Electricity", "Airtel", "Jio recharge"]],
  ]
  for (let d = start; d < today; d = addDays(d, 1)) {
    const weekend = [0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())
    for (const [category, account, min, max, notes] of everyday) {
      const chance = { Food: 0.65, Groceries: 0.22, Transport: 0.45, Shopping: 0.07, Fun: weekend ? 0.35 : 0.05, Bills: 0.04 }[category]!
      if (rand() < chance * (weekend ? 1.2 : 1)) {
        txns.push({
          type: "expense",
          amount: Math.round((min + rand() * (max - min)) / 100) * 100,
          accountId: acc(account),
          categoryId: cat(category),
          date: d,
          note: notes[Math.floor(rand() * notes.length)],
        })
      }
    }
    // ATM withdrawals into cash.
    if (rand() < 0.05) {
      txns.push({ type: "transfer", amount: 200000, accountId: acc("Main"), toAccountId: acc("Cash"), date: d, note: "ATM" })
    }
  }
  txns.push({ type: "income", amount: 1800000, accountId: acc("Main"), categoryId: cat("Freelance"), date: addDays(start, 50), note: "Landing page project" })

  // Plans.
  txns.push(
    { type: "expense", status: "planned", amount: 3500000, accountId: acc("Main"), categoryId: cat("Shopping"), date: addDays(today, 24), note: "New phone" },
    { type: "income", status: "planned", amount: 2500000, accountId: acc("Main"), categoryId: cat("Freelance"), date: addDays(today, 9), note: "Client invoice #14" }
  )

  // Protein: 1 kg, 27 scoops, opened 18 days ago.
  const [protein] = await db
    .insert(s.consumables)
    .values({
      name: "Whey protein 1 kg",
      unit: "scoop",
      unitsPerPack: 27,
      packCost: 270000,
      unitsPerDay: 1,
      countedOn: addDays(today, -18),
      unitsLeftAtCount: 27,
      reorderLeadDays: 3,
      accountId: acc("Main"),
      categoryId: cat("Health & fitness"),
    })
    .returning()
  txns.push({ type: "expense", amount: 270000, accountId: acc("Main"), categoryId: cat("Health & fitness"), date: addDays(today, -18), consumableId: protein.id, note: "Whey protein 1 kg" })

  for (let i = 0; i < txns.length; i += 200) await db.insert(s.transactions).values(txns.slice(i, i + 200))
  console.log(`Demo data: ${txns.length} transactions, 5 recurring items, 1 consumable.`)
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err)
    process.exit(1)
  }
)
