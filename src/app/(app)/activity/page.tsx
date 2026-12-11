import Link from "next/link"
import { Suspense } from "react"
import { CaretLeftIcon, CaretRightIcon, DownloadSimpleIcon, MagnifyingGlassIcon } from "@phosphor-icons/react/ssr"
import { Amount, EmptyState, PageHeader, Panel } from "@/components/kit"
import { TxnList } from "@/components/txn-list"
import { Skeleton } from "@/components/ui/skeleton"
import type { Transaction } from "@/db/schema"
import { addDays, addMonths, formatMonth, isDay, monthKey, shiftMonth } from "@/lib/dates"
import { getAccounts, getCategories, getPostedBetween, getToday } from "@/lib/data"
import { cn } from "@/lib/utils"

export const metadata = { title: "Passbook" }

type Search = { month?: string; account?: string; type?: string; q?: string; category?: string }

export default function ActivityPage({ searchParams }: PageProps<"/activity">) {
  return (
    <>
      <PageHeader title="Passbook" />
      <Suspense fallback={<Skeleton className="h-[70vh] rounded-lg" />}>
        <Passbook searchParams={searchParams as Promise<Search>} />
      </Suspense>
    </>
  )
}

async function Passbook({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams
  const today = await getToday()
  const month = sp.month && /^\d{4}-\d{2}$/.test(sp.month) && isDay(`${sp.month}-01`) ? sp.month : monthKey(today)
  const accountId = sp.account ? Number(sp.account) : null
  const type = sp.type === "income" || sp.type === "expense" || sp.type === "transfer" ? sp.type : null
  const categoryId = sp.category ? Number(sp.category) : null
  const q = (sp.q ?? "").trim().toLowerCase()

  const from = `${month}-01`
  const to = addDays(addMonths(from, 1), -1)
  // Everything from the start of this month onward, so we can walk the running balance back from today.
  const [accounts, categories, sinceStart] = await Promise.all([getAccounts(), getCategories(), getPostedBetween(from, "9999-12-31")])
  const account = accounts.find((a) => a.id === accountId) ?? null
  const catName = new Map(categories.map((c) => [c.id, c.name.toLowerCase()]))

  // Running balance: start from today's balance and undo each entry, newest first.
  const inScope = account ? new Set([account.id]) : new Set(accounts.filter((a) => a.includeInMain && !a.archived).map((a) => a.id))
  let running = accounts.filter((a) => inScope.has(a.id)).reduce((s, a) => s + a.balance, 0)
  const balances: Record<number, number> = {}
  for (const t of sinceStart) {
    balances[t.id] = running
    running -= effect(t, inScope)
  }

  const rows = sinceStart.filter((t) => {
    if (t.date < from || t.date > to) return false
    if (account && t.accountId !== account.id && t.toAccountId !== account.id) return false
    if (type && t.type !== type) return false
    if (categoryId && t.categoryId !== categoryId) return false
    if (q && !(t.note ?? "").toLowerCase().includes(q) && !(t.categoryId && catName.get(t.categoryId)?.includes(q))) return false
    return true
  })
  const inSum = rows.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0)
  const outSum = rows.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0)
  const showBalances = !type && !categoryId && !q

  const href = (patch: Partial<Search>) => {
    const next = { ...sp, month, ...patch }
    const params = new URLSearchParams(Object.entries(next).filter(([, v]) => v != null && v !== "") as [string, string][])
    if (params.get("month") === monthKey(today)) params.delete("month")
    const s = params.toString()
    return `/activity${s ? `?${s}` : ""}`
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Month + summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Link href={href({ month: shiftMonth(month, -1) })} aria-label="Previous month" className="grid size-10 place-items-center rounded-md text-pencil hover:bg-secondary hover:text-foreground">
            <CaretLeftIcon className="size-4" />
          </Link>
          <span className="min-w-36 text-center text-lg font-semibold tracking-tight">{formatMonth(month)}</span>
          <Link
            href={href({ month: shiftMonth(month, 1) })}
            aria-label="Next month"
            className={cn("grid size-10 place-items-center rounded-md text-pencil hover:bg-secondary hover:text-foreground", month >= monthKey(today) && "pointer-events-none opacity-30")}
          >
            <CaretRightIcon className="size-4" />
          </Link>
        </div>
        <div className="flex items-center gap-5 text-sm">
          <span>
            <span className="text-pencil">In </span>
            <Amount value={inSum} tone="income" />
          </span>
          <span>
            <span className="text-pencil">Out </span>
            <Amount value={outSum} />
          </span>
          <a
            href={`/api/export?from=${from}&to=${to}`}
            className="hidden items-center gap-1.5 text-pencil hover:text-foreground sm:flex"
            download
          >
            <DownloadSimpleIcon className="size-4" /> CSV
          </a>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3">
        <form action="/activity" className="relative">
          {Object.entries({ month: month === monthKey(today) ? undefined : month, account: sp.account, type: sp.type, category: sp.category }).map(
            ([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />
          )}
          <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-pencil" />
          <input
            name="q"
            defaultValue={sp.q}
            placeholder="Search notes and categories"
            className="h-11 w-full border-b border-input bg-transparent pl-6 text-base outline-none placeholder:text-pencil/60 focus:border-credit md:text-sm"
          />
        </form>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          <FilterChip href={href({ account: undefined })} active={!account}>
            All accounts
          </FilterChip>
          {accounts
            .filter((a) => !a.archived)
            .map((a) => (
              <FilterChip key={a.id} href={href({ account: String(a.id) })} active={account?.id === a.id}>
                <span className="size-2 rounded-full" style={{ background: a.color }} />
                {a.name}
              </FilterChip>
            ))}
          <span className="mx-1 w-px shrink-0 bg-rule" />
          {(
            [
              [undefined, "Everything"],
              ["expense", "Out"],
              ["income", "In"],
              ["transfer", "Moves"],
            ] as const
          ).map(([t, label]) => (
            <FilterChip key={label} href={href({ type: t })} active={(type ?? undefined) === t}>
              {label}
            </FilterChip>
          ))}
        </div>
        {(q || categoryId) && (
          <p className="text-sm text-pencil">
            Showing {rows.length} {rows.length === 1 ? "entry" : "entries"}
            {categoryId && ` in ${categories.find((c) => c.id === categoryId)?.name ?? "a category"}`}
            {q && ` matching "${sp.q}"`}.{" "}
            <Link href={href({ q: undefined, category: undefined })} className="text-foreground underline underline-offset-4">
              Clear
            </Link>
          </p>
        )}
      </div>

      <Panel className="overflow-hidden py-1 lg:py-3">
        {rows.length ? (
          <TxnList txns={rows} categories={categories} accounts={accounts} today={today} grouped balances={showBalances ? balances : undefined} />
        ) : (
          <EmptyState title={q || type || categoryId ? "Nothing matches these filters." : `No entries in ${formatMonth(month)}.`}>
            {q || type || categoryId ? "Try a different search or clear the filters." : "Entries you add for this month will be listed here, newest first."}
          </EmptyState>
        )}
      </Panel>
    </div>
  )
}

function effect(t: Transaction, scope: Set<number>): number {
  if (t.type === "income") return scope.has(t.accountId) ? t.amount : 0
  if (t.type === "expense") return scope.has(t.accountId) ? -t.amount : 0
  const out = scope.has(t.accountId) ? -t.amount : 0
  const into = t.toAccountId && scope.has(t.toAccountId) ? t.amount : 0
  return out + into
}

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex h-9 shrink-0 items-center gap-2 rounded-full border border-rule px-3.5 text-sm text-pencil transition-colors hover:border-pencil hover:text-foreground",
        active && "border-transparent bg-foreground text-background hover:border-transparent hover:text-background"
      )}
    >
      {children}
    </Link>
  )
}
