import { and, asc, eq, gte, lte } from "drizzle-orm"
import { db, schema as s } from "@/db"
import { isDay } from "@/lib/dates"
import { getSessionRole } from "@/lib/session"

/** CSV of posted entries in a date range: /api/export?from=2026-12-01&to=2026-12-31 */
export async function GET(request: Request) {
  const role = await getSessionRole()
  if (!role) return new Response("Sign in first", { status: 401 })
  if (role === "demo") return new Response("Export isn't available in the demo.", { status: 403 })
  const url = new URL(request.url)
  const from = url.searchParams.get("from") ?? "1900-01-01"
  const to = url.searchParams.get("to") ?? "9999-12-31"
  if (!isDay(from) || !isDay(to)) return new Response("Use from/to as YYYY-MM-DD", { status: 400 })

  const [rows, accounts, categories] = await Promise.all([
    db
      .select()
      .from(s.transactions)
      .where(and(eq(s.transactions.status, "posted"), gte(s.transactions.date, from), lte(s.transactions.date, to)))
      .orderBy(asc(s.transactions.date), asc(s.transactions.id)),
    db.select().from(s.accounts),
    db.select().from(s.categories),
  ])
  const acc = new Map(accounts.map((a) => [a.id, a.name]))
  const cat = new Map(categories.map((c) => [c.id, c.name]))
  const esc = (v: string | number | null | undefined) => {
    const str = v == null ? "" : String(v)
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
  }
  const lines = [
    ["Date", "Type", "Amount (INR)", "Account", "To account", "Category", "Note"].join(","),
    ...rows.map((t) =>
      [t.date, t.type, (t.amount / 100).toFixed(2), acc.get(t.accountId), t.toAccountId ? acc.get(t.toAccountId) : "", t.categoryId ? cat.get(t.categoryId) : "", t.note]
        .map(esc)
        .join(",")
    ),
  ]
  return new Response("\uFEFF" + lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="labyrinth-${from}-to-${to}.csv"`,
    },
  })
}
