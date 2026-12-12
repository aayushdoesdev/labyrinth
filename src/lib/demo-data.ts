/**
 * Sample data for the demo account. It lives only in memory and is never written
 * to the database. Everything is dated relative to `today`, so the demo always
 * looks current: about 4 months of history, recurring bills, a salary, two plans,
 * a protein pack and two savings goals.
 */
import type { Account, Category, Consumable, Goal, RecurringRule, RecurringSkip, Transaction } from "@/db/schema"
import { addDays, addMonths, monthStart, type Day } from "./dates"

export type DemoData = {
  accounts: Account[]
  categories: Category[]
  rules: RecurringRule[]
  consumables: Consumable[]
  transactions: Transaction[]
  skips: RecurringSkip[]
  goals: Goal[]
}

const CREATED = new Date("2026-01-01T00:00:00Z")

const expenseCategories = [
  ["Food", "#FF9F6E", "fork-knife", 800000],
  ["Groceries", "#9BD97A", "basket", 500000],
  ["Transport", "#7CC4F0", "bus", null],
  ["Rent", "#C9A2F5", "house", null],
  ["Bills", "#F2C14B", "lightning", null],
  ["Subscriptions", "#F07BB8", "repeat", null],
  ["EMI", "#E8735C", "bank", null],
  ["Health & fitness", "#5FD4B4", "heartbeat", null],
  ["Shopping", "#F5A3C7", "bag", 400000],
  ["Fun", "#FFD166", "confetti", null],
  ["Other", "#A39E90", "dots", null],
] as const

const incomeCategories = [
  ["Salary", "#C8F25A", "briefcase"],
  ["Freelance", "#8FE0A8", "laptop"],
  ["Refund", "#8FD3F0", "arrow-u-up-left"],
  ["Other income", "#CFCAB8", "coins"],
] as const

export function buildDemoData(today: Day): DemoData {
  const start = addMonths(monthStart(today), -4)

  const accounts: Account[] = [
    { id: 1, name: "Main", kind: "bank", color: "#C8F25A", openingBalance: 8500000, includeInMain: true, archived: false, sortOrder: 0, createdAt: CREATED },
    { id: 2, name: "Cash", kind: "cash", color: "#F2B84B", openingBalance: 300000, includeInMain: true, archived: false, sortOrder: 1, createdAt: CREATED },
  ]
  const MAIN = 1
  const CASH = 2

  const categories: Category[] = [
    ...expenseCategories.map(([name, color, icon, monthlyBudget], i) => ({
      id: i + 1,
      name,
      kind: "expense" as const,
      color,
      icon,
      monthlyBudget,
      archived: false,
      sortOrder: i,
    })),
    ...incomeCategories.map(([name, color, icon], i) => ({
      id: expenseCategories.length + i + 1,
      name,
      kind: "income" as const,
      color,
      icon,
      monthlyBudget: null,
      archived: false,
      sortOrder: i,
    })),
  ]
  const cat = (name: string) => categories.find((c) => c.name === name)!.id

  const rule = (id: number, r: Partial<RecurringRule> & Pick<RecurringRule, "name" | "type" | "amount" | "categoryId" | "startDate">): RecurringRule => ({
    id,
    accountId: MAIN,
    frequency: "monthly",
    interval: 1,
    endDate: null,
    totalInstallments: null,
    installmentsPaidBefore: 0,
    active: true,
    note: null,
    createdAt: CREATED,
    ...r,
  })
  const rules: RecurringRule[] = [
    rule(1, { name: "Salary", type: "income", amount: 9500000, categoryId: cat("Salary"), startDate: start }),
    rule(2, { name: "Rent", type: "expense", amount: 2200000, categoryId: cat("Rent"), startDate: addDays(start, 4) }),
    rule(3, { name: "Claude Pro", type: "expense", amount: 199900, categoryId: cat("Subscriptions"), startDate: addDays(start, 17) }),
    rule(4, { name: "Bike EMI", type: "expense", amount: 420000, categoryId: cat("EMI"), startDate: addDays(start, 13), totalInstallments: 24, installmentsPaidBefore: 6 }),
    rule(5, { name: "Gym", type: "expense", amount: 1500000, categoryId: cat("Health & fitness"), startDate: addDays(start, 9), frequency: "yearly" }),
  ]

  const consumables: Consumable[] = [
    {
      id: 1,
      name: "Whey protein 1 kg",
      unit: "scoop",
      unitsPerPack: 27,
      packCost: 270000,
      unitsPerDay: 1,
      countedOn: addDays(today, -18),
      unitsLeftAtCount: 27,
      reorderLeadDays: 3,
      accountId: MAIN,
      categoryId: cat("Health & fitness"),
      active: true,
      createdAt: CREATED,
    },
  ]

  const transactions: Transaction[] = []
  const add = (t: Partial<Transaction> & Pick<Transaction, "type" | "amount" | "date">) =>
    transactions.push({
      id: transactions.length + 1,
      status: "posted",
      accountId: MAIN,
      toAccountId: null,
      categoryId: null,
      note: null,
      recurringRuleId: null,
      occurrenceDate: null,
      consumableId: null,
      createdAt: CREATED,
      ...t,
    })

  // Every past occurrence of each rule has been paid or received.
  for (const r of rules) {
    let n = 0
    for (let d = r.startDate; d < today; d = r.frequency === "yearly" ? addMonths(r.startDate, 12 * ++n) : addMonths(r.startDate, ++n)) {
      add({ type: r.type, amount: r.amount, accountId: r.accountId, categoryId: r.categoryId, date: d, recurringRuleId: r.id, occurrenceDate: d, note: r.name })
    }
  }

  // Everyday spending with a bit of rhythm (weekends cost more). Seeded, so it's the same every time.
  const rand = mulberry32(42)
  const everyday: [string, number, number, number, string[]][] = [
    ["Food", MAIN, 18000, 65000, ["Swiggy", "Zomato", "Lunch", "Chai & samosa", "Dinner out"]],
    ["Groceries", MAIN, 40000, 180000, ["Blinkit", "Zepto", "Big Basket", "Sabzi"]],
    ["Transport", CASH, 3000, 25000, ["Auto", "Metro card", "Rapido", "Petrol"]],
    ["Shopping", MAIN, 50000, 350000, ["Amazon", "Myntra", "Decathlon"]],
    ["Fun", MAIN, 20000, 150000, ["Movie", "Bowling", "Concert"]],
    ["Bills", MAIN, 49900, 120000, ["Electricity", "Airtel", "Jio recharge"]],
  ]
  for (let d = start; d < today; d = addDays(d, 1)) {
    const weekend = [0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())
    for (const [category, accountId, min, max, notes] of everyday) {
      const chance = { Food: 0.65, Groceries: 0.22, Transport: 0.45, Shopping: 0.07, Fun: weekend ? 0.35 : 0.05, Bills: 0.04 }[category]!
      if (rand() < chance * (weekend ? 1.2 : 1)) {
        add({
          type: "expense",
          amount: Math.round((min + rand() * (max - min)) / 100) * 100,
          accountId,
          categoryId: cat(category),
          date: d,
          note: notes[Math.floor(rand() * notes.length)],
        })
      }
    }
    if (rand() < 0.05) add({ type: "transfer", amount: 200000, accountId: MAIN, toAccountId: CASH, date: d, note: "ATM" })
  }
  add({ type: "income", amount: 1800000, categoryId: cat("Freelance"), date: addDays(start, 50), note: "Landing page project" })

  // Plans, and the protein pack that was opened 18 days ago.
  add({ type: "expense", status: "planned", amount: 3500000, categoryId: cat("Shopping"), date: addDays(today, 24), note: "New phone" })
  add({ type: "income", status: "planned", amount: 2500000, categoryId: cat("Freelance"), date: addDays(today, 9), note: "Client invoice #14" })
  add({ type: "expense", amount: 270000, categoryId: cat("Health & fitness"), date: addDays(today, -18), consumableId: 1, note: "Whey protein 1 kg" })

  const goals: Goal[] = [
    {
      id: 1,
      name: "Acoustic guitar",
      target: 2000000,
      targetDate: `${addMonths(monthStart(today), 2).slice(0, 7)}-14`,
      saved: 800000,
      accountId: MAIN,
      categoryId: cat("Fun"),
      done: false,
      createdAt: CREATED,
    },
    {
      id: 2,
      name: "Goa trip",
      target: 4500000,
      targetDate: `${addMonths(monthStart(today), 5).slice(0, 7)}-10`,
      saved: 500000,
      accountId: MAIN,
      categoryId: cat("Fun"),
      done: false,
      createdAt: CREATED,
    },
  ]

  return { accounts, categories, rules, consumables, transactions, skips: [], goals }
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
