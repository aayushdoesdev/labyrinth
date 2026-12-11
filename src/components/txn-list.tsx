"use client"

import { ArrowsLeftRightIcon, CalendarCheckIcon } from "@phosphor-icons/react"
import { Amount, CategoryBadge } from "@/components/kit"
import { useQuickAdd } from "@/components/quick-add/context"
import { daysBetween, formatDay, relativeDay } from "@/lib/dates"
import { cn } from "@/lib/utils"

export type ListTxn = {
  id: number
  type: "expense" | "income" | "transfer"
  status: "posted" | "planned"
  amount: number
  accountId: number
  toAccountId: number | null
  categoryId: number | null
  note: string | null
  date: string
  recurringRuleId: number | null
  consumableId: number | null
}
export type ListCategory = { id: number; name: string; color: string; icon: string }
export type ListAccount = { id: number; name: string; color: string }

type Props = {
  txns: ListTxn[]
  categories: ListCategory[]
  accounts: ListAccount[]
  today: string
  /** Group under day headings. */
  grouped?: boolean
  /** Running balance per row, keyed by transaction id (passbook view). */
  balances?: Record<number, number>
  className?: string
}

export function TxnList({ txns, categories, accounts, today, grouped = false, balances, className }: Props) {
  const { open } = useQuickAdd()
  const cat = new Map(categories.map((c) => [c.id, c]))
  const acc = new Map(accounts.map((a) => [a.id, a]))

  const groups: { date: string; items: ListTxn[] }[] = []
  for (const t of txns) {
    const last = groups.at(-1)
    if (grouped && last && last.date === t.date) last.items.push(t)
    else if (grouped) groups.push({ date: t.date, items: [t] })
    else if (last) last.items.push(t)
    else groups.push({ date: t.date, items: [t] })
  }

  return (
    <div className={className}>
      {balances && (
        <div className="figures hidden grid-cols-[minmax(0,1fr)_9rem_8rem_8rem_9rem] gap-4 border-b border-rule px-5 pb-2 text-xs text-pencil lg:grid">
          <span>Particulars</span>
          <span>Account</span>
          <span className="text-right">Withdrawal</span>
          <span className="text-right">Deposit</span>
          <span className="text-right">Balance</span>
        </div>
      )}
      {groups.map((g) => {
        const dayIn = g.items.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0)
        const dayOut = g.items.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0)
        return (
          <section key={g.date + g.items[0].id}>
            {grouped && (
              <h3 className="sticky top-14 z-10 flex items-baseline justify-between gap-3 border-b border-rule bg-background/95 px-4 py-2 backdrop-blur-sm sm:px-5 lg:top-0">
                <span className="text-sm font-semibold">
                  <DayLabel day={g.date} today={today} />
                </span>
                <span className="figures flex gap-3 text-xs text-pencil">
                  {dayIn > 0 && <Amount value={dayIn} tone="income" sign="auto" />}
                  {dayOut > 0 && <Amount value={dayOut} tone="muted" sign="auto" />}
                </span>
              </h3>
            )}
            <ul className="divide-y divide-rule/70">
              {g.items.map((t) => {
                const c = t.categoryId ? cat.get(t.categoryId) : undefined
                const a = acc.get(t.accountId)
                const to = t.toAccountId ? acc.get(t.toAccountId) : undefined
                const title = t.note || c?.name || (t.type === "transfer" ? "Transfer" : t.type === "income" ? "Income" : "Expense")
                const meta = t.type === "transfer" ? `${a?.name ?? "?"} → ${to?.name ?? "?"}` : [c && t.note ? c.name : null, a?.name].filter(Boolean).join(", ")
                return (
                  <li key={t.id}>
                    <button
                      onClick={() => open({ edit: t })}
                      className={cn(
                        "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/60 focus-visible:bg-secondary focus-visible:outline-none sm:px-5",
                        balances && "lg:grid-cols-[auto_minmax(0,1fr)_9rem_8rem_8rem_9rem] lg:gap-4"
                      )}
                    >
                      {t.type === "transfer" ? (
                        <span className="grid size-9 place-items-center rounded-md bg-transfer/12 text-transfer">
                          <ArrowsLeftRightIcon weight="bold" className="size-4" />
                        </span>
                      ) : (
                        <CategoryBadge icon={c?.icon} color={c?.color} match={title} />
                      )}
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 truncate text-[15px] font-medium">
                          <span className="truncate">{title}</span>
                          {t.recurringRuleId && <CalendarCheckIcon aria-label="Recurring" className="size-3.5 shrink-0 text-pencil" />}
                        </span>
                        <span className={cn("block truncate text-[13px] text-pencil", balances && "lg:hidden")}>
                          {!grouped && `${formatDay(t.date, { day: "numeric", month: "short" })}, `}
                          {meta}
                        </span>
                        {balances && c && t.note && <span className="hidden truncate text-[13px] text-pencil lg:block">{c.name}</span>}
                      </span>
                      {balances ? (
                        <>
                          <span className="hidden truncate text-sm text-pencil lg:block">{t.type === "transfer" ? `${a?.name} → ${to?.name}` : a?.name}</span>
                          <span className="hidden text-right lg:block">
                            {(t.type === "expense" || t.type === "transfer") && <Amount value={t.amount} tone={t.type === "transfer" ? "transfer" : "neutral"} />}
                          </span>
                          <span className="hidden text-right lg:block">{t.type === "income" && <Amount value={t.amount} tone="income" />}</span>
                          <span className="hidden text-right lg:block">
                            {balances[t.id] != null && <Amount value={balances[t.id]} tone="muted" />}
                          </span>
                          <span className="text-right lg:hidden">
                            <Amount value={t.amount} tone={t.type === "expense" ? "neutral" : t.type} sign="auto" className="text-[15px]" />
                          </span>
                        </>
                      ) : (
                        <Amount value={t.amount} tone={t.type === "expense" ? "neutral" : t.type} sign="auto" className="text-[15px]" />
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function DayLabel({ day, today }: { day: string; today: string }) {
  const near = Math.abs(daysBetween(today, day)) <= 1
  const date = formatDay(day, { weekday: "short", day: "numeric", month: "short" })
  return near ? (
    <>
      {relativeDay(day, today)} <span className="font-normal text-pencil">{date}</span>
    </>
  ) : (
    <>{date}</>
  )
}
