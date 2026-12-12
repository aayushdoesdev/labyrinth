"use client"

import { useState } from "react"
import { CaretDownIcon } from "@phosphor-icons/react"
import { Amount, EmptyState, Panel } from "@/components/kit"
import { EditPlanned, PlanButton } from "@/components/outlook/plan-buttons"
import type { EditableTxn } from "@/components/quick-add/context"
import { addDays, formatDay, formatMonth, monthKey, type Day } from "@/lib/dates"
import type { ForecastEvent } from "@/lib/forecast"
import type { MonthOutlook } from "@/lib/outlook"
import { cn } from "@/lib/utils"

const TAGS: Partial<Record<ForecastEvent["source"], { label: string; className: string }>> = {
  planned: { label: "plan", className: "bg-secondary text-pencil" },
  goal: { label: "goal", className: "bg-credit/15 text-credit" },
  trial: { label: "trying", className: "bg-due/15 text-due" },
  usual: { label: "estimate", className: "bg-secondary text-pencil" },
}

export function SourceTag({ source }: { source: ForecastEvent["source"] }) {
  const tag = TAGS[source]
  if (!tag) return null
  return <span className={cn("shrink-0 rounded-sm px-1.5 text-[11px]", tag.className)}>{tag.label}</span>
}

export function EventRow({
  e,
  count = 1,
  today,
  plannedById,
}: {
  e: ForecastEvent
  count?: number
  today: Day
  plannedById: Map<number, EditableTxn>
}) {
  const txn = e.source === "planned" ? plannedById.get(e.refId) : undefined
  const overdue = e.date < today
  const label = (
    <>
      {e.label}
      {count > 1 && e.source !== "usual" && <span className="text-pencil"> ×{count}</span>}
    </>
  )
  return (
    <li className="flex items-baseline justify-between gap-3 py-1 text-sm">
      <span className="flex min-w-0 items-baseline gap-2">
        <span className={cn("figures w-12 shrink-0 text-[12px]", overdue ? "text-due" : "text-pencil")}>
          {overdue ? "Overdue" : e.source === "usual" && count > 1 ? "Daily" : formatDay(e.date, { day: "numeric", month: "short" })}
        </span>
        {txn ? <EditPlanned txn={txn}>{label}</EditPlanned> : <span className="truncate">{label}</span>}
        <SourceTag source={e.source} />
      </span>
      <Amount value={e.amount} tone={e.amount >= 0 ? "income" : "expense"} sign="always" className="shrink-0" />
    </li>
  )
}

type Row = ForecastEvent & { count: number }

/** Weekly or repeated items (four gym sessions, 31 days of usual spending) read better as one line. */
function groupEvents(events: ForecastEvent[]): Row[] {
  const rows = new Map<string, Row>()
  for (const e of events) {
    const key = e.source === "planned" || e.source === "trial" ? `${e.source}:${e.refId}` : `${e.source}:${e.refId}:${e.label}:${Math.sign(e.amount)}`
    const row = rows.get(key)
    if (row) {
      row.amount += e.amount
      row.count++
    } else rows.set(key, { ...e, count: 1 })
  }
  return [...rows.values()]
}

const MONTH_ROWS = 8

/**
 * One card per month. On phones each month is a compact row (month, where you end,
 * the change) that opens up when tapped; from tablet width up they're all open.
 */
export function MonthList({ months, today, plannedById }: { months: MonthOutlook[]; today: Day; plannedById: Map<number, EditableTxn> }) {
  const [open, setOpen] = useState<Set<string>>(() => new Set([months[0]?.month]))
  const toggle = (m: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(m)) next.delete(m)
      else next.add(m)
      return next
    })
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
      {months.map((m) => (
        <MonthCard key={m.month} m={m} today={today} plannedById={plannedById} open={open.has(m.month)} onToggle={() => toggle(m.month)} />
      ))}
    </div>
  )
}

function MonthCard({
  m,
  today,
  plannedById,
  open,
  onToggle,
}: {
  m: MonthOutlook
  today: Day
  plannedById: Map<number, EditableTxn>
  open: boolean
  onToggle: () => void
}) {
  const isCurrent = m.month === monthKey(today)
  const short = m.lowest.balance < 0
  const net = m.closing - m.opening
  const rows = groupEvents(m.events)
  const shown = new Set([...rows].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, MONTH_ROWS))
  const ordered = rows.filter((r) => shown.has(r))
  const planDay = isCurrent ? addDays(today, 1) : `${m.month}-01`
  const trying = rows.some((r) => r.source === "trial")

  return (
    <Panel className={cn("flex flex-col", short && "border-debit/50", trying && !short && "border-due/40")}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left sm:px-5 md:cursor-default md:pt-4 md:pb-0"
      >
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold tracking-tight">
            {formatMonth(m.month, true)}
            {isCurrent && <span className="ml-2 text-[12px] font-normal text-pencil">rest of the month</span>}
          </span>
          <span className="mt-0.5 block text-[13px] text-pencil">
            Ends at <Amount value={m.closing} tone={m.closing < 0 ? "expense" : "neutral"} className="text-[15px]" />
            {short && <span className="ml-2 text-debit md:hidden">runs short</span>}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <Amount value={net} tone={net >= 0 ? "income" : "expense"} sign="always" className="text-[13px]" />
          <CaretDownIcon className={cn("size-4 text-pencil transition-transform md:hidden", open && "rotate-180")} />
        </span>
      </button>

      <div className={cn("flex-1 flex-col", open ? "flex" : "hidden", "md:flex")}>
        <dl className="mx-4 mt-1 grid grid-cols-3 rounded-md border border-rule text-[13px] sm:mx-5 md:mt-3">
          <div className="px-3 py-2">
            <dt className="text-[11px] text-pencil">Start</dt>
            <dd>
              <Amount value={m.opening} tone={m.opening < 0 ? "expense" : "neutral"} />
            </dd>
          </div>
          <div className="border-l border-rule px-3 py-2">
            <dt className="text-[11px] text-pencil">In</dt>
            <dd>
              <Amount value={m.income} tone="income" />
            </dd>
          </div>
          <div className="border-l border-rule px-3 py-2">
            <dt className="text-[11px] text-pencil">Out</dt>
            <dd>
              <Amount value={m.expense} />
            </dd>
          </div>
        </dl>

        <p className={cn("mx-4 mt-2 text-[12px] sm:mx-5", short ? "text-debit" : "text-pencil")}>
          {short ? "Runs short: " : "Lowest: "}
          <Amount value={m.lowest.balance} tone={short ? "expense" : "muted"} className={short ? undefined : "text-foreground"} /> on{" "}
          {formatDay(m.lowest.date, { day: "numeric", month: "short" })}
        </p>

        <div className="flex-1 px-4 pt-3 pb-1 sm:px-5">
          {ordered.length ? (
            <ul className="flex flex-col">
              {ordered.map((e, i) => (
                <EventRow key={i} e={e} count={e.count} today={today} plannedById={plannedById} />
              ))}
              {rows.length > ordered.length && <li className="py-1 text-[12px] text-pencil">and {rows.length - ordered.length} smaller items</li>}
            </ul>
          ) : (
            <EmptyState title="Nothing expected yet." className="px-0 py-3" />
          )}
        </div>

        <div className="flex gap-2 border-t border-rule px-4 py-3 sm:px-5">
          <PlanButton date={planDay}>Plan expense</PlanButton>
          <PlanButton date={planDay} type="income">
            Expected income
          </PlanButton>
        </div>
      </div>
    </Panel>
  )
}
