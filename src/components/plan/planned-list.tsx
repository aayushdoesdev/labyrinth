"use client"

import { useTransition } from "react"
import { toast } from "sonner"
import { CalendarPlusIcon, CheckIcon } from "@phosphor-icons/react"
import { markPlannedDone } from "@/actions/transactions"
import { brandFor } from "@/components/brands"
import { Amount, CategoryBadge } from "@/components/kit"
import { useQuickAdd } from "@/components/quick-add/context"
import type { ListAccount, ListCategory, ListTxn } from "@/components/txn-list"
import { Button } from "@/components/ui/button"
import { daysBetween, formatDay, relativeDay } from "@/lib/dates"
import { formatINR } from "@/lib/money"
import { cn } from "@/lib/utils"

/**
 * One-off plans: a date block, what it is, when, the amount and a Done button.
 * Tap the name to edit, move or delete it.
 */
export function PlannedList({
  txns,
  categories,
  accounts,
  today,
}: {
  txns: ListTxn[]
  categories: ListCategory[]
  accounts: ListAccount[]
  today: string
}) {
  const cat = new Map(categories.map((c) => [c.id, c]))
  const acc = new Map(accounts.map((a) => [a.id, a]))
  const totalIn = txns.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0)
  const totalOut = txns.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0)

  return (
    <>
      <div className="flex flex-wrap gap-x-6 gap-y-1 border-b border-rule px-4 py-3 text-[13px] text-pencil sm:px-5">
        <span>
          Expected in <Amount value={totalIn} tone="income" className="ml-1 text-sm" />
        </span>
        <span>
          Planned out <Amount value={totalOut} className="ml-1 text-sm" />
        </span>
      </div>
      <ul className="divide-y divide-rule/70">
        {txns.map((t) => (
          <PlannedRow
            key={t.id}
            t={t}
            category={t.categoryId ? cat.get(t.categoryId) : undefined}
            account={acc.get(t.accountId)}
            toAccount={t.toAccountId ? acc.get(t.toAccountId) : undefined}
            today={today}
          />
        ))}
      </ul>
    </>
  )
}

function PlannedRow({
  t,
  category,
  account,
  toAccount,
  today,
}: {
  t: ListTxn
  category?: ListCategory
  account?: ListAccount
  toAccount?: ListAccount
  today: string
}) {
  const { open } = useQuickAdd()
  const [pending, start] = useTransition()
  const days = daysBetween(today, t.date)
  const overdue = days < 0
  const isDue = days <= 0
  const title = t.note || category?.name || (t.type === "income" ? "Expected income" : t.type === "transfer" ? "Planned move" : "Planned expense")
  const where = t.type === "transfer" ? `${account?.name ?? "?"} → ${toAccount?.name ?? "?"}` : [t.note ? category?.name : null, account?.name].filter(Boolean).join(", ")
  const verb = t.type === "income" ? "Received" : "Done"

  function done() {
    start(async () => {
      const res = await markPlannedDone({ id: t.id })
      if (!res.ok) return void toast.error(res.error)
      toast.success(`${title}: ${verb.toLowerCase()}`, { description: formatINR(t.amount) })
    })
  }

  return (
    <li className={cn("flex items-center gap-3 px-4 py-3 sm:px-5", pending && "opacity-50")}>
      <div className="figures w-9 shrink-0 text-center leading-none sm:w-11">
        <span className={cn("block text-lg font-medium", isDue && "text-due")}>{formatDay(t.date, { day: "numeric" })}</span>
        <span className="mt-1 block text-[11px] text-pencil">{formatDay(t.date, { month: "short" })}</span>
      </div>
      {category || brandFor(title) ? (
        <CategoryBadge icon={category?.icon} color={category?.color} match={title} className="max-sm:hidden" />
      ) : (
        <span className="hidden size-9 shrink-0 place-items-center rounded-md bg-secondary text-pencil sm:grid">
          <CalendarPlusIcon weight="duotone" className="size-[18px]" />
        </span>
      )}
      <button type="button" onClick={() => open({ edit: t })} className="min-w-0 flex-1 text-left" aria-label={`Edit ${title}`}>
        <span className="block truncate text-[15px] font-medium">{title}</span>
        <span className="block truncate text-[13px] text-pencil">
          {overdue ? <span className="text-due">Overdue {relativeDay(t.date, today).replace(" ago", "")}</span> : relativeDay(t.date, today)}
          {where && `, ${where}`}
        </span>
      </button>
      <Amount value={t.amount} tone={t.type === "income" ? "income" : t.type === "transfer" ? "transfer" : "neutral"} sign="auto" className="text-[15px]" />
      <Button size="sm" variant={isDue ? "due" : "outline"} onClick={done} disabled={pending} aria-label={`${verb}: ${title}`} className="ml-1 shrink-0">
        <CheckIcon weight="bold" />
        <span className="hidden sm:inline">{verb}</span>
      </Button>
    </li>
  )
}
