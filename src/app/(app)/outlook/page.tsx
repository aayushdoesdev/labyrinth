import { Suspense } from "react"
import { Amount, EmptyState, PageHeader, Panel, PanelHeader } from "@/components/kit"
import { ForecastChart } from "@/components/charts/forecast-chart"
import { EditPlanned, PlanButton } from "@/components/outlook/plan-buttons"
import type { EditableTxn } from "@/components/quick-add/context"
import { Skeleton } from "@/components/ui/skeleton"
import { addDays, formatDay, formatMonth, monthEnd, monthKey, type Day } from "@/lib/dates"
import { getOutlook, getPlanned } from "@/lib/data"
import type { ForecastEvent } from "@/lib/forecast"
import type { MonthOutlook, Pending } from "@/lib/outlook"
import { cn } from "@/lib/utils"

export const metadata = { title: "Outlook" }

const MONTHS = 6

export default function OutlookPage() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Outlook" />
          <div className="flex flex-col gap-6">
            <Skeleton className="h-64 rounded-lg" />
            <Skeleton className="h-80 rounded-lg" />
          </div>
        </>
      }
    >
      <Outlook />
    </Suspense>
  )
}

async function Outlook() {
  const [{ today, main, forecast, months, pendingThisMonth }, planned] = await Promise.all([getOutlook(MONTHS), getPlanned()])
  const plannedById = new Map<number, EditableTxn>(
    planned.map((t) => [
      t.id,
      { id: t.id, type: t.type, status: t.status, amount: t.amount, accountId: t.accountId, toAccountId: t.toAccountId, categoryId: t.categoryId, note: t.note, date: t.date },
    ])
  )
  const below = forecast.lowest.balance < 0
  const last = months.at(-1)!

  return (
    <>
      <PageHeader title="Outlook">
        <PlanButton date={addDays(today, 1)} variant="solid">
          Plan a purchase
        </PlanButton>
      </PageHeader>

      <div className="flex flex-col gap-6">
        <ProjectedPanel today={today} main={main} pending={pendingThisMonth} plannedById={plannedById} />

        <Panel className="overflow-hidden">
          <PanelHeader
            title={`The next ${MONTHS} months`}
            hint="Every bill, EMI, salary, restock and plan you've added, through the end of the last month shown."
          />
          <div className="px-2 pb-2 sm:px-4">
            <ForecastChart series={forecast.series} lowest={forecast.lowest} monthEnd={monthEnd(today)} />
          </div>
          <p className="border-t border-rule px-4 py-3 text-sm sm:px-5">
            {below ? (
              <span className="text-debit">
                You run short on {formatDay(forecast.lowest.date, { day: "numeric", month: "long" })}: your balance would be{" "}
                <Amount value={forecast.lowest.balance} tone="expense" />. Move a plan later or cut something before then.
              </span>
            ) : (
              <span className="text-pencil">
                Lowest point is <Amount value={forecast.lowest.balance} className="text-foreground" /> on{" "}
                {formatDay(forecast.lowest.date, { day: "numeric", month: "long" })}. By the end of {formatMonth(last.month, true).split(" ")[0]} you&rsquo;d have{" "}
                <Amount value={forecast.end} className="text-foreground" />.
              </span>
            )}
          </p>
        </Panel>

        <section>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">Month by month</h2>
              <p className="mt-0.5 text-[13px] text-pencil">Add a big purchase to a month to see whether that month&rsquo;s money covers it.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {months.map((m) => (
              <MonthCard key={m.month} m={m} today={today} plannedById={plannedById} />
            ))}
          </div>
        </section>
      </div>
    </>
  )
}

/* ───────────── projected balance ───────────── */

function ProjectedPanel({
  today,
  main,
  pending,
  plannedById,
}: {
  today: Day
  main: number
  pending: Pending
  plannedById: Map<number, EditableTxn>
}) {
  const eom = monthEnd(today)
  return (
    <Panel>
      <PanelHeader
        title="Projected balance"
        hint={
          <>
            Your balance once everything still pending until {formatDay(eom, { day: "numeric", month: "long" })} goes through. Nothing here has
            happened yet{pending.overdue > 0 ? `, and ${pending.overdue} overdue ${pending.overdue === 1 ? "item counts" : "items count"} as today` : ""}.
          </>
        }
      />
      <dl className="grid grid-cols-2 border-y border-rule sm:grid-cols-4">
        <Figure label="Now">
          <Amount value={main} tone={main < 0 ? "expense" : "neutral"} />
        </Figure>
        <Figure label="Still coming in" className="border-l">
          <Amount value={pending.incoming} tone="income" sign="always" />
        </Figure>
        <Figure label="Still to pay" className="border-t sm:border-t-0 sm:border-l">
          <Amount value={-pending.outgoing} tone="expense" />
        </Figure>
        <Figure label="After all of it" className="border-t border-l sm:border-t-0" strong>
          <Amount value={pending.projected} tone={pending.projected < 0 ? "expense" : "neutral"} />
        </Figure>
      </dl>
      <div className="grid grid-cols-1 md:grid-cols-2">
        <PendingList title="Expected income" items={pending.inItems} today={today} plannedById={plannedById} empty="No income expected before month end." />
        <PendingList
          title="Bills and plans to pay"
          items={pending.outItems}
          today={today}
          plannedById={plannedById}
          empty="Nothing left to pay this month."
          className="border-t border-rule md:border-t-0 md:border-l"
        />
      </div>
    </Panel>
  )
}

function Figure({ label, className, strong, children }: { label: string; className?: string; strong?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("border-rule px-4 py-3 sm:px-5", className)}>
      <dt className="text-[12px] text-pencil">{label}</dt>
      <dd className={cn("mt-1", strong ? "text-xl font-semibold sm:text-2xl" : "text-base sm:text-lg")}>{children}</dd>
    </div>
  )
}

function PendingList({
  title,
  items,
  today,
  plannedById,
  empty,
  className,
}: {
  title: string
  items: ForecastEvent[]
  today: Day
  plannedById: Map<number, EditableTxn>
  empty: string
  className?: string
}) {
  return (
    <div className={cn("px-4 py-3 sm:px-5", className)}>
      <p className="text-[12px] text-pencil">{title}</p>
      {items.length ? (
        <ul className="mt-1.5 flex flex-col">
          {items.map((e, i) => (
            <EventRow key={i} e={e} today={today} plannedById={plannedById} />
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 py-1 text-sm text-pencil">{empty}</p>
      )}
    </div>
  )
}

/* ───────────── months ───────────── */

type Row = ForecastEvent & { count: number }

/** Weekly or repeated items (four gym sessions, two restocks) read better as one line. */
function groupEvents(events: ForecastEvent[]): Row[] {
  const rows = new Map<string, Row>()
  for (const e of events) {
    const key = e.source === "planned" ? `p:${e.refId}` : `${e.source}:${e.refId}:${e.label}:${Math.sign(e.amount)}`
    const row = rows.get(key)
    if (row) {
      row.amount += e.amount
      row.count++
    } else rows.set(key, { ...e, count: 1 })
  }
  return [...rows.values()]
}

const MONTH_ROWS = 8

function MonthCard({ m, today, plannedById }: { m: MonthOutlook; today: Day; plannedById: Map<number, EditableTxn> }) {
  const isCurrent = m.month === monthKey(today)
  const short = m.lowest.balance < 0
  const net = m.closing - m.opening
  const rows = groupEvents(m.events)
  const shown = [...rows].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, MONTH_ROWS)
  const shownSet = new Set(shown)
  const ordered = rows.filter((r) => shownSet.has(r))
  const planDay = isCurrent ? addDays(today, 1) : `${m.month}-01`

  return (
    <Panel className={cn("flex flex-col", short && "border-debit/50")}>
      <header className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-5">
        <div>
          <h3 className="text-[15px] font-semibold tracking-tight">
            {formatMonth(m.month, true)}
            {isCurrent && <span className="ml-2 text-[12px] font-normal text-pencil">rest of the month</span>}
          </h3>
          <p className="mt-0.5 text-[13px] text-pencil">
            Ends at <Amount value={m.closing} tone={m.closing < 0 ? "expense" : "neutral"} className="text-[15px]" />
          </p>
        </div>
        <span className={cn("figures text-[13px]", net >= 0 ? "text-credit" : "text-debit")}>
          <Amount value={net} tone={net >= 0 ? "income" : "expense"} sign="always" />
        </span>
      </header>

      <dl className="mx-4 mt-3 grid grid-cols-3 rounded-md border border-rule text-[13px] sm:mx-5">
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
    </Panel>
  )
}

function EventRow({ e, count = 1, today, plannedById }: { e: ForecastEvent; count?: number; today: Day; plannedById: Map<number, EditableTxn> }) {
  const txn = e.source === "planned" ? plannedById.get(e.refId) : undefined
  const overdue = e.date < today
  const label = (
    <>
      {e.label}
      {count > 1 && <span className="text-pencil"> ×{count}</span>}
    </>
  )
  return (
    <li className="flex items-baseline justify-between gap-3 py-1 text-sm">
      <span className="flex min-w-0 items-baseline gap-2">
        <span className={cn("figures w-12 shrink-0 text-[12px]", overdue ? "text-due" : "text-pencil")}>
          {overdue ? "Overdue" : formatDay(e.date, { day: "numeric", month: "short" })}
        </span>
        {txn ? <EditPlanned txn={txn}>{label}</EditPlanned> : <span className="truncate">{label}</span>}
        {e.source === "planned" && <span className="shrink-0 rounded-sm bg-secondary px-1.5 text-[11px] text-pencil">plan</span>}
      </span>
      <Amount value={e.amount} tone={e.amount >= 0 ? "income" : "expense"} sign="always" className="shrink-0" />
    </li>
  )
}
