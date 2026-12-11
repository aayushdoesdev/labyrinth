import Link from "next/link"
import { Suspense } from "react"
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react/ssr"
import { AddOnDay } from "@/components/add-on-day"
import { Amount, EmptyState, PageHeader, Panel, PanelHeader } from "@/components/kit"
import { MonthGrid, type DayPlan } from "@/components/month-grid"
import { DueList } from "@/components/plan/due-list"
import { TxnList } from "@/components/txn-list"
import { Skeleton } from "@/components/ui/skeleton"
import { daysBetween, formatDay, formatMonth, isDay, monthEnd, monthKey, shiftMonth } from "@/lib/dates"
import { getAccounts, getCategories, getPostedBetween, getToday, getUpcoming } from "@/lib/data"
import { dailyNet } from "@/lib/insights"

export const metadata = { title: "Calendar" }

export default function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  return (
    <>
      <PageHeader title="Calendar" />
      <Suspense fallback={<Skeleton className="h-[70vh] rounded-lg" />}>
        <CalendarView searchParams={searchParams as Promise<{ month?: string; day?: string }>} />
      </Suspense>
    </>
  )
}

async function CalendarView({ searchParams }: { searchParams: Promise<{ month?: string; day?: string }> }) {
  const sp = await searchParams
  const today = await getToday()
  const month = sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : monthKey(sp.day && isDay(sp.day) ? sp.day : today)
  const selected = sp.day && isDay(sp.day) && monthKey(sp.day) === month ? sp.day : monthKey(today) === month ? today : `${month}-01`
  const from = `${month}-01`
  const to = monthEnd(from)
  const horizon = Math.max(120, daysBetween(today, to) + 1)

  const [posted, upcoming, categories, accounts] = await Promise.all([getPostedBetween(from, to), getUpcoming(horizon), getCategories(), getAccounts()])
  const monthUpcoming = upcoming.filter((i) => i.date >= from && i.date <= to && !i.overdue)
  const upcomingByDay = new Map<string, DayPlan>()
  for (const i of monthUpcoming) {
    const row = upcomingByDay.get(i.date) ?? { income: 0, expense: 0, count: 0 }
    if (i.type === "income") row.income += i.amount
    else row.expense += i.amount
    row.count++
    upcomingByDay.set(i.date, row)
  }

  const dayPosted = posted.filter((t) => t.date === selected)
  const dayUpcoming = monthUpcoming.filter((i) => i.date === selected)
  const spent = posted.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0)
  const earned = posted.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0)
  const toCome = monthUpcoming.reduce((s, i) => s + (i.type === "income" ? i.amount : i.type === "expense" ? -i.amount : 0), 0)

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <Panel className="p-3 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <Link href={`/calendar?month=${shiftMonth(month, -1)}`} aria-label="Previous month" className="grid size-10 place-items-center rounded-md text-pencil hover:bg-secondary hover:text-foreground">
              <CaretLeftIcon className="size-4" />
            </Link>
            <h2 className="min-w-40 text-center text-lg font-semibold tracking-tight">{formatMonth(month)}</h2>
            <Link href={`/calendar?month=${shiftMonth(month, 1)}`} aria-label="Next month" className="grid size-10 place-items-center rounded-md text-pencil hover:bg-secondary hover:text-foreground">
              <CaretRightIcon className="size-4" />
            </Link>
            {month !== monthKey(today) && (
              <Link href="/calendar" className="ml-1 text-sm text-pencil underline underline-offset-4 hover:text-foreground">
                Today
              </Link>
            )}
          </div>
          <div className="flex gap-4 text-sm">
            <span>
              <span className="text-pencil">In </span>
              <Amount value={earned} tone="income" />
            </span>
            <span>
              <span className="text-pencil">Out </span>
              <Amount value={spent} />
            </span>
            {monthUpcoming.length > 0 && (
              <span>
                <span className="text-pencil">Still to come </span>
                <Amount value={toCome} tone={toCome >= 0 ? "income" : "neutral"} sign="always" />
              </span>
            )}
          </div>
        </div>
        <MonthGrid month={month} today={today} posted={dailyNet(posted)} upcoming={upcomingByDay} selected={selected} size="full" />
      </Panel>

      <Panel className="self-start overflow-hidden">
        <PanelHeader
          title={formatDay(selected, { weekday: "long", day: "numeric", month: "long" })}
          hint={selected === today ? "Today" : selected > today ? `In ${daysBetween(today, selected)} days` : undefined}
          action={<AddOnDay date={selected} planned={selected > today} />}
        />
        {dayPosted.length === 0 && dayUpcoming.length === 0 ? (
          <EmptyState title={selected > today ? "Nothing planned for this day." : "Nothing recorded on this day."} />
        ) : (
          <>
            {dayPosted.length > 0 && <TxnList txns={dayPosted} categories={categories} accounts={accounts} today={today} />}
            {dayUpcoming.length > 0 && (
              <>
                <p className="border-t border-rule px-4 pt-3 pb-1 text-[13px] text-pencil sm:px-5">Expected</p>
                <DueList items={dayUpcoming} categories={categories} today={today} />
              </>
            )}
          </>
        )}
      </Panel>
    </div>
  )
}

