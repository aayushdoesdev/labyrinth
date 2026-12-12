import Link from "next/link"
import { Suspense } from "react"
import { ArrowDownRightIcon, ArrowUpRightIcon, CaretRightIcon } from "@phosphor-icons/react/ssr"
import { Amount, EmptyState, Masked, Panel, PanelHeader } from "@/components/kit"
import { ForecastChart } from "@/components/charts/forecast-chart"
import { MonthGrid, type DayPlan } from "@/components/month-grid"
import { ConsumableCard } from "@/components/plan/consumable-card"
import { DueList } from "@/components/plan/due-list"
import { TxnList } from "@/components/txn-list"
import { Skeleton } from "@/components/ui/skeleton"
import { addDays, formatDay, formatMonth, monthEnd } from "@/lib/dates"
import { getAccounts, getCategories, getConsumableCards, getForecast, getMonthPace, getMonthSummary, getPostedBetween, getUpcoming } from "@/lib/data"
import { dailyNet } from "@/lib/insights"
import { formatINR } from "@/lib/money"
import { cn } from "@/lib/utils"

export const metadata = { title: "Home" }

export default function HomePage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard />
    </Suspense>
  )
}

async function Dashboard() {
  const [{ today, main, forecast, pendingThisMonth: pending }, accounts, month, upcoming, categories, consumables, pace] = await Promise.all([
    getForecast(90),
    getAccounts(),
    getMonthSummary(),
    getUpcoming(),
    getCategories(),
    getConsumableCards(),
    getMonthPace(),
  ])
  const recent = await getPostedBetween(addDays(today, -45), today)
  const due = upcoming.filter((i) => i.overdue || i.date <= addDays(today, 14))
  const net = month.income - month.expense
  const eom = monthEnd(today)
  const ribbon = forecast.series.slice(0, 46)
  const ribbonLowest = ribbon.reduce((lo, p) => (p.balance < lo.balance ? p : lo), ribbon[0])
  const visibleAccounts = accounts.filter((a) => !a.archived)

  const upcomingByDay = new Map<string, DayPlan>()
  for (const i of upcoming) {
    const row = upcomingByDay.get(i.date) ?? { income: 0, expense: 0, count: 0 }
    if (i.type === "income") row.income += i.amount
    else row.expense += i.amount
    row.count++
    upcomingByDay.set(i.date, row)
  }

  const spendDelta = month.expense - month.prevExpenseSameDay

  return (
    <div className="grid grid-cols-1 gap-4 pt-5 lg:grid-cols-12 lg:gap-5 lg:pt-10">
      {/* ── Balance + forecast ribbon ── */}
      <Panel className="flex flex-col overflow-hidden lg:col-span-8">
        <div className="px-4 pt-5 sm:px-6 sm:pt-6">
          <p className="text-sm text-pencil">
            Main balance <span className="text-pencil/60">on {formatDay(today, { day: "numeric", month: "long" })}</span>
          </p>
          <Amount
            value={main}
            display
            tone={main < 0 ? "expense" : "neutral"}
            className="mt-1 block animate-rise text-[3.4rem] leading-[0.95] font-semibold [font-stretch:85%] sm:text-[5rem] lg:text-[5.75rem]"
          />
          <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-sm text-pencil">
            {net >= 0 ? <ArrowUpRightIcon weight="bold" className="size-4 text-credit" /> : <ArrowDownRightIcon weight="bold" className="size-4 text-debit" />}
            <Amount value={net} tone={net >= 0 ? "income" : "expense"} sign="always" />
            <span>so far in {formatMonth(month.month, true).split(" ")[0]}</span>
          </p>
        </div>

        <div className="mt-5 flex-1 px-2 sm:px-3">
          <ForecastChart className="lg:h-full lg:min-h-28"
            compact series={ribbon} lowest={ribbonLowest} monthEnd={eom <= ribbon.at(-1)!.date ? eom : undefined} />
        </div>
        <dl className="grid grid-cols-3 border-t border-rule">
          <Stat label="Lowest ahead" hint={formatDay(ribbonLowest.date, { day: "numeric", month: "short" })}>
            <Amount value={ribbonLowest.balance} tone={ribbonLowest.balance < 0 ? "expense" : "neutral"} />
          </Stat>
          <Stat label="Month end" hint={formatDay(eom, { day: "numeric", month: "short" })} border>
            <Amount value={forecast.endOfMonth} tone={forecast.endOfMonth < 0 ? "expense" : "neutral"} />
          </Stat>
          <Stat label="In 90 days" hint={formatDay(forecast.series.at(-1)!.date, { day: "numeric", month: "short" })} border>
            <Amount value={forecast.end} tone={forecast.end < 0 ? "expense" : "neutral"} />
          </Stat>
        </dl>
      </Panel>

      {/* ── Right column: this month + in and out ── */}
      <div className="grid grid-cols-2 gap-4 lg:col-span-4 lg:grid-cols-1 lg:gap-5">
        <Panel className="col-span-2 flex flex-col justify-between overflow-hidden lg:col-span-1">
          <MonthCard pace={pace} today={today} />
          <Link
            href="/outlook"
            className="group flex items-center justify-between gap-3 border-t border-rule px-4 py-3 text-[13px] text-pencil transition-colors hover:text-foreground sm:px-5"
          >
            <span>
              After everything due this month{" "}
              <Amount value={pending.projected} tone={pending.projected < 0 ? "expense" : "neutral"} className="ml-1 text-[15px]" />
            </span>
            <span className="flex shrink-0 items-center gap-0.5 group-hover:text-foreground">
              Outlook <CaretRightIcon className="size-3.5" />
            </span>
          </Link>
        </Panel>
        <Panel className="p-4 sm:p-5">
          <p className="text-sm text-pencil">In this month</p>
          <Amount value={month.income} tone="income" className="mt-2 block text-xl sm:text-2xl" />
          {pending.incoming > 0 && (
            <p className="mt-1.5 text-[13px] text-pencil">
              <Amount value={pending.incoming} tone="income" sign="always" /> still expected
            </p>
          )}
        </Panel>
        <Panel className="p-4 sm:p-5">
          <p className="text-sm text-pencil">Out this month</p>
          <Amount value={month.expense} className="mt-2 block text-xl sm:text-2xl" />
          {month.prevExpenseSameDay > 0 && (
            <p className="mt-1.5 text-[13px] text-pencil">
              <span className={spendDelta > 0 ? "text-debit" : "text-credit"}><Masked>{formatINR(Math.abs(spendDelta))}</Masked></span>{" "}
              {spendDelta > 0 ? "more" : "less"} than last month by today
            </p>
          )}
          {pending.outgoing > 0 && (
            <p className="mt-1 text-[13px] text-pencil">
              <Amount value={pending.outgoing} tone="expense" sign="auto" /> still to pay
            </p>
          )}
        </Panel>
      </div>

      {/* ── Accounts ── */}
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 sm:mx-0 sm:px-0 lg:col-span-12 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]">
        {visibleAccounts.map((a) => (
          <Link
            key={a.id}
            href={`/activity?account=${a.id}`}
            className={cn(
              "group flex min-w-44 flex-col gap-3 rounded-lg border border-rule bg-leaf p-4 transition-colors hover:border-pencil",
              a.kind === "cash" && "border-dashed"
            )}
          >
            <span className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2">
                <span className="size-2.5 rounded-[3px]" style={{ background: a.color }} />
                {a.name}
              </span>
              <span className="text-[12px] text-pencil">{a.kind === "cash" ? "In hand" : a.includeInMain ? "" : "Not in main"}</span>
            </span>
            <Amount value={a.balance} tone={a.balance < 0 ? "expense" : "neutral"} className="text-lg" />
          </Link>
        ))}
      </div>

      {/* ── Due & upcoming ── */}
      <Panel className="lg:col-span-7">
        <PanelHeader
          title="Due and coming up"
          hint="The next two weeks. Tap the tick when it's paid or received."
          action={
            <Link href="/plan" className="flex items-center gap-0.5 text-sm text-pencil hover:text-foreground">
              Plan <CaretRightIcon className="size-3.5" />
            </Link>
          }
        />
        {due.length ? (
          <DueList items={due.slice(0, 8)} categories={categories} today={today} dense />
        ) : (
          <EmptyState title="Nothing due in the next two weeks.">
            Add rent, EMIs or subscriptions in <Link href="/plan" className="underline underline-offset-4">Plan</Link> and they&rsquo;ll show up here.
          </EmptyState>
        )}
        {due.length > 8 && (
          <Link href="/plan" className="block border-t border-rule px-5 py-3 text-sm text-pencil hover:text-foreground">
            {due.length - 8} more in Plan
          </Link>
        )}
      </Panel>

      {/* ── Calendar ── */}
      <Panel className="lg:col-span-5">
        <PanelHeader
          title={formatMonth(month.month)}
          action={
            <Link href="/calendar" className="flex items-center gap-0.5 text-sm text-pencil hover:text-foreground">
              Calendar <CaretRightIcon className="size-3.5" />
            </Link>
          }
        />
        <div className="px-3 pb-4 sm:px-4">
          <MonthGrid month={month.month} today={today} posted={dailyNet(month.transactions)} upcoming={upcomingByDay} />
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 px-1 text-[12px] text-pencil">
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-[3px] bg-debit/40" /> Darker = spent more
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-[6px] rounded-full bg-credit" /> Money in
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-[6px] rounded-full border border-due" /> Coming up
            </span>
          </p>
        </div>
      </Panel>

      {/* ── Consumables ── */}
      {consumables.some((c) => c.active) && (
        <Panel className="lg:col-span-5">
          <PanelHeader title="Running low" hint="Things you buy in packs and use every day." />
          <div className="flex flex-col divide-y divide-rule/70">
            {consumables
              .filter((c) => c.active)
              .sort((a, b) => (a.status.daysLeft ?? 9e9) - (b.status.daysLeft ?? 9e9))
              .map((c) => (
                <div key={c.id} className="px-4 py-4 sm:px-5">
                  <ConsumableCard c={c} compact />
                </div>
              ))}
          </div>
        </Panel>
      )}

      {/* ── Recent ── */}
      <Panel className={cn(consumables.some((c) => c.active) ? "lg:col-span-7" : "lg:col-span-12")}>
        <PanelHeader
          title="Recent entries"
          action={
            <Link href="/activity" className="flex items-center gap-0.5 text-sm text-pencil hover:text-foreground">
              Passbook <CaretRightIcon className="size-3.5" />
            </Link>
          }
        />
        {recent.length ? (
          <TxnList txns={recent.slice(0, 7)} categories={categories} accounts={accounts} today={today} className="pb-2" />
        ) : (
          <EmptyState title="No entries yet.">Use the + button to add your first expense or income.</EmptyState>
        )}
      </Panel>
    </div>
  )
}

/**
 * What this month should leave you with, and how your day-to-day spending
 * compares with your own usual pace.
 */
function MonthCard({ pace, today }: { pace: Awaited<ReturnType<typeof getMonthPace>>; today: string }) {
  const saving = pace.saving >= 0
  const hasUsual = pace.usualPerDay > 0
  const diff = pace.everydaySoFar - pace.everydayExpected
  const over = diff > 0
  const scale = Math.max(pace.everydayMonth, pace.everydaySoFar, 1)
  return (
    <div className="p-4 sm:p-5">
      <p className="text-sm text-pencil">This month</p>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <Amount
          value={Math.abs(pace.saving)}
          display
          tone={saving ? "neutral" : "expense"}
          className="text-[2.6rem] leading-none font-semibold [font-stretch:85%]"
        />
        <span className={saving ? "text-pencil" : "text-debit"}>{saving ? "on track to save" : "more out than in"}</span>
      </p>
      <p className="mt-2 text-[13px] leading-relaxed text-pencil">
        You started {formatMonth(today.slice(0, 7), true).split(" ")[0]} with <Amount value={pace.startBalance} tone="muted" className="text-foreground" /> and
        should end it around <Amount value={pace.projectedEnd} tone="muted" className="text-foreground" />
        {pace.basis === "usual" && pace.usualIncluded ? ", counting bills, plans and your usual spending." : ", counting bills and plans but not day-to-day spending."}
      </p>

      <div className="mt-4 border-t border-rule pt-3">
        <p className="flex items-baseline justify-between gap-3 text-[13px]">
          <span className="text-pencil">Day-to-day spending</span>
          <span>
            <Amount value={pace.everydaySoFar} />
            {hasUsual && (
              <>
                {" "}
                <span className="text-pencil">of {pace.basis === "estimate" ? "about" : "usual"}</span> <Amount value={pace.everydayMonth} tone="muted" />
              </>
            )}
          </span>
        </p>
        {hasUsual ? (
          <>
            <div className="relative mt-2 h-1.5 rounded-full bg-secondary" aria-hidden>
              <div
                className={over ? "h-full rounded-full bg-debit" : "h-full rounded-full bg-credit"}
                style={{ width: `${Math.max(pace.everydaySoFar > 0 ? 1.5 : 0, Math.min(100, (pace.everydaySoFar / scale) * 100))}%` }}
              />
              <span
                className="absolute -top-1 h-3.5 w-0.5 rounded-full bg-foreground"
                style={{ left: `${Math.min(100, (pace.everydayExpected / scale) * 100)}%` }}
                title="Where your usual pace puts you today"
              />
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-pencil">
              <span className={over ? "text-debit" : "text-credit"}>
                <Masked>{formatINR(Math.abs(diff))}</Masked> {over ? "over" : "under"}
              </span>{" "}
              your {pace.basis === "estimate" ? "pace so far" : "usual pace"} for today.{" "}
              {pace.daysLeft > 0 &&
                (pace.perDayToStayUsual > 0 ? (
                  <>
                    Keep to <Amount value={pace.perDayToStayUsual} className="text-foreground" /> a day for the {pace.daysLeft} days left to finish on{" "}
                    {pace.basis === "estimate" ? "that pace" : "your usual"}.
                  </>
                ) : (
                  <>You&rsquo;ve already spent {pace.basis === "estimate" ? "a month at that pace" : "your usual for the month"}.</>
                ))}
            </p>
            {pace.basis === "estimate" && (
              <p className="mt-1 text-[12px] text-pencil/70">
                Rough pace from your first {pace.historyDays} days of entries. It settles once you have two weeks.
              </p>
            )}
          </>
        ) : (
          <p className="mt-2 text-[13px] leading-relaxed text-pencil">
            {pace.historyDays < 5
              ? "Add a few more days of entries and this turns into a bar showing how you're pacing against your usual spending."
              : "No day-to-day spending from your main accounts in the last 90 days to measure a pace against. Bills, restocks and accounts not in Main aren't counted here."}
          </p>
        )}
      </div>
    </div>
  )
}

function Stat({ label, hint, border, children }: { label: string; hint: string; border?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("px-4 py-3 sm:px-6", border && "border-l border-rule")}>
      <dt className="text-[12px] text-pencil">
        {label} <span className="hidden text-pencil/60 sm:inline">{hint}</span>
      </dt>
      <dd className="mt-1 text-sm sm:text-base">{children}</dd>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 pt-5 lg:grid-cols-12 lg:gap-5 lg:pt-10">
      <Skeleton className="h-80 rounded-lg lg:col-span-8" />
      <Skeleton className="h-80 rounded-lg lg:col-span-4" />
      <Skeleton className="h-24 rounded-lg lg:col-span-12" />
      <Skeleton className="h-96 rounded-lg lg:col-span-7" />
      <Skeleton className="h-96 rounded-lg lg:col-span-5" />
    </div>
  )
}
