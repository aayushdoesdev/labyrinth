import { Suspense } from "react"
import { Amount, PageHeader, Panel, PanelHeader } from "@/components/kit"
import { ForecastChart } from "@/components/charts/forecast-chart"
import { UsualToggle } from "@/components/outlook/usual-toggle"
import { DueList } from "@/components/plan/due-list"
import { PlanBoard, type PlanRule } from "@/components/plan/plan-board"
import { Skeleton } from "@/components/ui/skeleton"
import { addDays, formatDay } from "@/lib/dates"
import { getAccounts, getCategories, getConsumableCards, getForecast, getPlanned, getRules, getUpcoming } from "@/lib/data"
import { describeSchedule, expandRule, lastOccurrence, monthlyEquivalent } from "@/lib/recurrence"

export const metadata = { title: "Plan" }

export default function PlanPage() {
  return (
    <>
      <PageHeader title="Plan" />
      <Suspense fallback={<Skeleton className="h-[70vh] rounded-lg" />}>
        <Plan />
      </Suspense>
    </>
  )
}

async function Plan() {
  const [{ today, main, forecast, usual }, rules, planned, consumables, accounts, categories, upcoming] = await Promise.all([
    getForecast(90),
    getRules(),
    getPlanned(),
    getConsumableCards(),
    getAccounts(),
    getCategories(),
    getUpcoming(),
  ])
  const overdue = upcoming.filter((i) => i.overdue || i.date <= today)
  const below = forecast.lowest.balance < 0

  const planRules: PlanRule[] = rules.map((r) => ({
    ...r,
    schedule: describeSchedule(r) + (r.frequency === "monthly" ? ` on the ${ordinal(Number(r.startDate.slice(8)))}` : ""),
    next: upcoming.find((i) => i.source === "recurring" && i.refId === r.id)?.date ?? expandRule(r, today, addDays(today, 800))[0] ?? null,
    last: lastOccurrence(r),
    paid: r.paidInApp,
    monthly: monthlyEquivalent(r.amount, r),
  }))

  return (
    <div className="flex flex-col gap-6">
      <Panel className="overflow-hidden">
        <PanelHeader
          title="Where your balance is heading"
          hint={
            <>
              Today&rsquo;s <Amount value={main} tone="muted" className="text-foreground" /> plus everything due, expected, restocked and planned over the
              next 90 days{usual.include && usual.perDay > 0 ? ", and your usual day-to-day spending" : ""}.
            </>
          }
          action={<UsualToggle perDay={usual.perDay} include={usual.include} className="hidden sm:flex" />}
        />
        <UsualToggle perDay={usual.perDay} include={usual.include} className="px-4 pb-2 sm:hidden" />
        <div className="px-2 pb-2 sm:px-4">
          <ForecastChart series={forecast.series} lowest={forecast.lowest} monthLines markBig />
        </div>
        <p className="border-t border-rule px-4 py-3 text-sm sm:px-5">
          {below ? (
            <span className="text-debit">
              Your balance dips below zero to <Amount value={forecast.lowest.balance} tone="expense" /> on{" "}
              {formatDay(forecast.lowest.date, { day: "numeric", month: "long" })}. Move money in or push something back before then.
            </span>
          ) : (
            <span className="text-pencil">
              Lowest point is <Amount value={forecast.lowest.balance} className="text-foreground" /> on{" "}
              {formatDay(forecast.lowest.date, { day: "numeric", month: "long" })}. You end the 90 days at{" "}
              <Amount value={forecast.end} className="text-foreground" />.
            </span>
          )}
        </p>
      </Panel>

      {overdue.length > 0 && (
        <Panel className="border-due/40">
          <PanelHeader title="Needs a tick" hint="Due today or earlier and not marked yet." />
          <DueList items={overdue} categories={categories} today={today} />
        </Panel>
      )}

      <PlanBoard
        rules={planRules}
        planned={planned}
        consumables={consumables.map((c) => ({
          ...c,
          form: {
            id: c.id,
            name: c.name,
            unit: c.unit,
            unitsPerPack: c.unitsPerPack,
            packCost: c.packCost,
            unitsPerDay: c.unitsPerDay,
            unitsLeftNow: c.status.unitsLeft,
            reorderLeadDays: c.reorderLeadDays,
            accountId: c.accountId,
            categoryId: c.categoryId,
          },
        }))}
        accounts={accounts}
        categories={categories}
        today={today}
      />
    </div>
  )
}

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"]
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}
