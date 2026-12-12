"use client"

import { useMemo, useState } from "react"
import { FlaskIcon } from "@phosphor-icons/react"
import { Amount, PageHeader, Panel, PanelHeader } from "@/components/kit"
import { ForecastChart } from "@/components/charts/forecast-chart"
import { GoalsSection, type GoalView } from "@/components/outlook/goals-section"
import type { GoalFormValue } from "@/components/outlook/goal-form"
import { EventRow, MonthList } from "@/components/outlook/months"
import { PlanButton } from "@/components/outlook/plan-buttons"
import { TryPanel, type Trial } from "@/components/outlook/try-panel"
import { UsualToggle } from "@/components/outlook/usual-toggle"
import type { EditableTxn } from "@/components/quick-add/context"
import { addDays, formatDay, formatMonth, monthEnd, monthKey, type Day } from "@/lib/dates"
import { buildForecast, type ForecastEvent } from "@/lib/forecast"
import { goalStatus } from "@/lib/goals"
import { monthlyOutlook, pendingUntil, type Pending } from "@/lib/outlook"
import { usualEvents } from "@/lib/usual"
import { cn } from "@/lib/utils"

type Option = { id: number; name: string }

export function OutlookView({
  today,
  main,
  to,
  events,
  usual,
  planned,
  goals,
  accounts,
  categories,
  defaultAccountId,
}: {
  today: Day
  main: number
  to: Day
  /** Bills, salary, plans, restocks and goals, as effects on the main balance. */
  events: ForecastEvent[]
  usual: { perDay: number; days: number; include: boolean }
  planned: EditableTxn[]
  goals: (GoalFormValue & { done: boolean })[]
  accounts: Option[]
  categories: Option[]
  defaultAccountId: number | undefined
}) {
  const [includeUsual, setIncludeUsual] = useState(usual.include)
  const [trying, setTrying] = useState(false)
  const [trials, setTrials] = useState<Trial[]>([])
  const plannedById = useMemo(() => new Map(planned.map((t) => [t.id, t])), [planned])

  const calc = useMemo(() => {
    const usualEvs = includeUsual ? usualEvents(usual.perDay, today, to) : []
    const trialEvs: ForecastEvent[] = trials.map((t) => ({
      date: t.date,
      amount: t.type === "expense" ? -t.amount : t.amount,
      label: t.name,
      source: "trial",
      refId: t.id,
    }))
    const base = [...events, ...usualEvs]
    const all = [...base, ...trialEvs]
    const forecast = buildForecast(main, today, to, all)
    const baseline = trials.length ? buildForecast(main, today, to, base) : forecast
    return {
      forecast,
      months: monthlyOutlook(main, forecast.series),
      pending: pendingUntil(main, today, monthEnd(today), all),
      comparison: { endMonth: monthKey(to), end: forecast.end, baseEnd: baseline.end, lowest: forecast.lowest, baseLowest: baseline.lowest },
    }
  }, [events, includeUsual, usual.perDay, today, to, trials, main])

  const goalViews: GoalView[] = goals.map((g) => ({ ...g, status: goalStatus(g, today, calc.forecast.series) }))
  const { forecast, months, pending } = calc
  const below = forecast.lowest.balance < 0
  const lastMonth = formatMonth(monthKey(to), true).split(" ")[0]

  return (
    <>
      <PageHeader title="Outlook">
        <div className="flex flex-wrap gap-2">
          {!trying && (
            <button
              type="button"
              onClick={() => setTrying(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-due/50 px-3 text-sm text-due transition-colors hover:bg-due/10"
            >
              <FlaskIcon className="size-4" /> Try a purchase
            </button>
          )}
          <PlanButton date={addDays(today, 1)} variant="solid">
            Plan a purchase
          </PlanButton>
        </div>
      </PageHeader>

      <div className="flex flex-col gap-6">
        {trying && (
          <TryPanel
            today={today}
            trials={trials}
            onAdd={(t) => setTrials((prev) => [...prev, { ...t, id: Date.now() }])}
            onRemove={(id) => setTrials((prev) => prev.filter((t) => t.id !== id))}
            onClose={() => {
              setTrying(false)
              setTrials([])
            }}
            accountId={defaultAccountId}
            comparison={calc.comparison}
          />
        )}

        <ProjectedPanel today={today} main={main} pending={pending} plannedById={plannedById} />

        <Panel className="overflow-hidden">
          <PanelHeader
            title="The next 6 months"
            hint={
              includeUsual && usual.perDay > 0
                ? "Bills, salary, restocks, plans and goals, plus your usual day-to-day spending."
                : "Bills, salary, restocks, plans and goals. Day-to-day spending isn't counted."
            }
            action={<UsualToggle perDay={usual.perDay} include={includeUsual} onChange={setIncludeUsual} className="hidden sm:flex" />}
          />
          <UsualToggle perDay={usual.perDay} include={includeUsual} onChange={setIncludeUsual} className="px-4 pb-2 sm:hidden" />
          <div className="px-2 pb-2 sm:px-4">
            <ForecastChart series={forecast.series} lowest={forecast.lowest} monthLines markBig />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-rule px-4 py-2 text-[12px] text-pencil sm:px-5">
            <Legend color="bg-[#3590BF]">Plan</Legend>
            <Legend color="bg-[#92AC00]">Goal</Legend>
            {trials.length > 0 && <Legend color="bg-due">Trying</Legend>}
            <Legend color={below ? "bg-[#C53829]" : "bg-foreground"}>Lowest point</Legend>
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
                {formatDay(forecast.lowest.date, { day: "numeric", month: "long" })}. By the end of {lastMonth} you&rsquo;d have{" "}
                <Amount value={forecast.end} className="text-foreground" />.
              </span>
            )}
          </p>
        </Panel>

        <GoalsSection goals={goalViews} today={today} accounts={accounts} categories={categories} />

        <section>
          <div className="mb-3">
            <h2 className="text-[15px] font-semibold tracking-tight">Month by month</h2>
            <p className="mt-0.5 text-[13px] text-pencil">Add a plan to a month, or try a purchase above, to see whether that month&rsquo;s money covers it.</p>
          </div>
          <MonthList months={months} today={today} plannedById={plannedById} />
        </section>
      </div>
    </>
  )
}

function Legend({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("size-2 rounded-full", color)} />
      {children}
    </span>
  )
}

function ProjectedPanel({ today, main, pending, plannedById }: { today: Day; main: number; pending: Pending; plannedById: Map<number, EditableTxn> }) {
  const eom = monthEnd(today)
  const withUsual = pending.usual > 0
  return (
    <Panel>
      <PanelHeader
        title="Projected balance"
        hint={
          <>
            Your balance once everything still pending until {formatDay(eom, { day: "numeric", month: "long" })} goes through. Nothing here has happened yet
            {pending.overdue > 0 ? `, and ${pending.overdue} overdue ${pending.overdue === 1 ? "item counts" : "items count"} as today` : ""}.
          </>
        }
      />
      <dl className={cn("grid grid-cols-2 border-y border-rule", withUsual ? "sm:grid-cols-5" : "sm:grid-cols-4")}>
        <Figure label="Now">
          <Amount value={main} tone={main < 0 ? "expense" : "neutral"} />
        </Figure>
        <Figure label="Still coming in" className="border-l">
          <Amount value={pending.incoming} tone="income" sign="always" />
        </Figure>
        <Figure label="Still to pay" className="border-t sm:border-t-0 sm:border-l">
          <Amount value={-pending.outgoing} tone="expense" />
        </Figure>
        {withUsual && (
          <Figure label="Usual spending" className="border-t border-l sm:border-t-0">
            <Amount value={-pending.usual} tone="expense" />
          </Figure>
        )}
        <Figure label="After all of it" className={cn("border-t sm:border-t-0 sm:border-l", withUsual ? "col-span-2 sm:col-span-1" : "border-l")} strong>
          <Amount value={pending.projected} tone={pending.projected < 0 ? "expense" : "neutral"} />
        </Figure>
      </dl>
      <div className="grid grid-cols-1 md:grid-cols-2">
        <PendingList title="Expected income" items={pending.inItems} today={today} plannedById={plannedById} empty="No income expected before month end." />
        <PendingList
          title="Bills, plans and goals to pay"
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
