import Link from "next/link"
import { Suspense } from "react"
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react/ssr"
import { InOutChart, PaceChart, SavingsChart } from "@/components/charts/insight-charts"
import { CHART } from "@/components/charts/palette"
import { Amount, CategoryBadge, EmptyState, Masked, PageHeader, Panel, PanelHeader } from "@/components/kit"
import { Skeleton } from "@/components/ui/skeleton"
import { daysInMonth, formatMonth, isDay, monthKey, shiftMonth } from "@/lib/dates"
import { getCategories, getHistory } from "@/lib/data"
import { byCategory, cumulativeSpend, fixedVsVariable, inMonth, monthlySeries, totals, weekdayPattern } from "@/lib/insights"
import { formatINR } from "@/lib/money"
import { cn } from "@/lib/utils"

export const metadata = { title: "Insights" }

export default function InsightsPage({ searchParams }: PageProps<"/insights">) {
  return (
    <>
      <PageHeader title="Insights" />
      <Suspense fallback={<Skeleton className="h-[70vh] rounded-lg" />}>
        <Insights searchParams={searchParams as Promise<{ month?: string }>} />
      </Suspense>
    </>
  )
}

async function Insights({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const sp = await searchParams
  const [{ today, txns }, categories] = await Promise.all([getHistory(13), getCategories()])
  const current = monthKey(today)
  const month = sp.month && /^\d{4}-\d{2}$/.test(sp.month) && isDay(`${sp.month}-01`) && sp.month <= current ? sp.month : current
  const prev = shiftMonth(month, -1)
  const isCurrent = month === current

  const mTx = inMonth(txns, month)
  const t = totals(mTx)
  const cats = byCategory(mTx)
  const catMap = new Map(categories.map((c) => [c.id, c]))
  const [y, m] = month.split("-").map(Number)
  const elapsed = isCurrent ? Number(today.slice(8, 10)) : daysInMonth(y, m - 1)
  const fixed = fixedVsVariable(mTx)
  const weekdays = weekdayPattern(txns.filter((x) => x.date >= `${shiftMonth(current, -2)}-01`))
  const series = monthlySeries(txns, current, 12)
  const curPace = cumulativeSpend(txns, month, isCurrent ? today : undefined)
  const prevPace = cumulativeSpend(txns, prev)
  const pace = curPace.map((c, i) => ({ day: c.day, current: c.total, previous: prevPace[i]?.total ?? null }))
  for (let i = curPace.length; i < prevPace.length; i++) pace.push({ day: i + 1, current: null, previous: prevPace[i].total })
  const savingsRate = t.income > 0 ? t.net / t.income : null
  const budgeted = categories.filter((c) => c.kind === "expense" && c.monthlyBudget)

  if (txns.length === 0) {
    return (
      <Panel>
        <EmptyState title="No history yet.">Insights fill in as you add entries. A couple of weeks is enough to see patterns.</EmptyState>
      </Panel>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-1">
        <Link href={`/insights?month=${prev}`} aria-label="Previous month" className="grid size-10 place-items-center rounded-md text-pencil hover:bg-secondary hover:text-foreground">
          <CaretLeftIcon className="size-4" />
        </Link>
        <h2 className="min-w-40 text-center text-lg font-semibold tracking-tight">{formatMonth(month)}</h2>
        <Link
          href={shiftMonth(month, 1) === current ? "/insights" : `/insights?month=${shiftMonth(month, 1)}`}
          aria-label="Next month"
          className={cn("grid size-10 place-items-center rounded-md text-pencil hover:bg-secondary hover:text-foreground", isCurrent && "pointer-events-none opacity-30")}
        >
          <CaretRightIcon className="size-4" />
        </Link>
      </div>

      {/* Headline figures */}
      <Panel className="grid grid-cols-2 gap-px overflow-hidden bg-rule lg:grid-cols-4">
        <Figure label="Spent">
          <Amount value={t.expense} />
        </Figure>
        <Figure label="Came in">
          <Amount value={t.income} tone="income" />
        </Figure>
        <Figure label="Kept" note={savingsRate != null ? `${Math.round(savingsRate * 100)}% of income` : "No income yet"}>
          <Amount value={t.net} tone={t.net >= 0 ? "income" : "expense"} sign="always" />
        </Figure>
        <Figure label="Per day" note={`over ${elapsed} days`}>
          <Amount value={Math.round(t.expense / Math.max(1, elapsed) / 100) * 100} />
        </Figure>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Where it went */}
        <Panel className="self-start">
          <PanelHeader title="Where it went" hint="Spending by category. Tap one to see the entries." />
          {cats.length ? (
            <ul className="flex flex-col gap-1 px-2 pb-3 sm:px-3">
              {cats.map(({ categoryId, total }) => {
                const c = categoryId ? catMap.get(categoryId) : undefined
                const share = t.expense ? total / t.expense : 0
                const max = cats[0].total
                const budget = c?.monthlyBudget ?? null
                const over = budget != null && total > budget
                return (
                  <li key={categoryId ?? "none"}>
                    <Link
                      href={`/activity?month=${month}${categoryId ? `&category=${categoryId}` : ""}&type=expense`}
                      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2 py-2 hover:bg-secondary/60"
                      title={`${c?.name ?? "Uncategorised"}: ${formatINR(total)} (${Math.round(share * 100)}%)`}
                    >
                      <CategoryBadge icon={c?.icon} color={c?.color} size="sm" />
                      <span className="min-w-0">
                        <span className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="truncate">{c?.name ?? "Uncategorised"}</span>
                          <span className="figures text-[12px] text-pencil">{Math.round(share * 100)}%</span>
                        </span>
                        <span className="relative mt-1.5 block h-2 rounded-[3px] bg-rule/60">
                          <span className="absolute inset-y-0 left-0 rounded-[3px]" style={{ width: `${(total / Math.max(max, budget ?? 0)) * 100}%`, background: CHART.out }} />
                          {budget != null && (
                            <span
                              aria-hidden
                              className="absolute -inset-y-1 w-0.5 rounded-full bg-foreground"
                              style={{ left: `${(budget / Math.max(max, budget)) * 100}%` }}
                            />
                          )}
                        </span>
                        {budget != null && (
                          <span className={cn("mt-1 block text-[12px]", over ? "text-debit" : "text-pencil")}>
                            {over ? (
                              <>
                                <Masked>{formatINR(total - budget)}</Masked> over the <Masked>{formatINR(budget)}</Masked> budget
                              </>
                            ) : (
                              <>
                                <Masked>{formatINR(budget - total)}</Masked> left of <Masked>{formatINR(budget)}</Masked>
                              </>
                            )}
                          </span>
                        )}
                      </span>
                      <Amount value={total} className="text-sm" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState title={`No spending in ${formatMonth(month)}.`} />
          )}
          {budgeted.length === 0 && cats.length > 0 && (
            <p className="border-t border-rule px-4 py-3 text-[13px] text-pencil sm:px-5">
              Set monthly budgets in <Link href="/settings" className="text-foreground underline underline-offset-4">Settings</Link> to see how close you are.
            </p>
          )}
        </Panel>

        <div className="flex flex-col gap-5">
          {/* Pace */}
          <Panel>
            <PanelHeader
              title="Spending pace"
              hint={
                isCurrent && curPace[elapsed - 1]?.total != null && prevPace[elapsed - 1]
                  ? paceHint(curPace[elapsed - 1].total!, prevPace[Math.min(elapsed, prevPace.length) - 1].total ?? 0)
                  : "Running total through the month, against the month before."
              }
            />
            <div className="px-3 pb-4 sm:px-5">
              <PaceChart data={pace} currentLabel={formatMonth(month, false)} previousLabel={formatMonth(prev, false)} />
            </div>
          </Panel>

          {/* Fixed vs variable */}
          <Panel>
            <PanelHeader title="Fixed and everyday" hint="Fixed is recurring bills, EMIs and pack restocks. Everyday is the rest, and it's where choices add up." />
            <div className="px-4 pb-5 sm:px-5">
              <SplitBar
                parts={[
                  { label: "Fixed", value: fixed.fixed, color: CHART.neutral },
                  { label: "Everyday", value: fixed.variable, color: CHART.out },
                ]}
              />
            </div>
          </Panel>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel>
          <PanelHeader title="Last 12 months" hint="Money in and money out, month by month." />
          <div className="px-3 pb-4 sm:px-5">
            <InOutChart data={series} />
          </div>
        </Panel>
        <div className="flex flex-col gap-5">
          <Panel>
            <PanelHeader title="Share of income kept" hint="Above the line you saved, below it you spent more than came in." />
            <div className="px-3 pb-4 sm:px-5">
              <SavingsChart data={series} />
            </div>
          </Panel>
          <Panel>
            <PanelHeader title="By day of the week" hint="Average spend on each weekday, last three months." />
            <div className="px-4 pb-5 sm:px-5">
              <Weekdays data={weekdays} />
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}

function paceHint(now: number, before: number) {
  const d = now - before
  if (Math.abs(d) < 100) return "Right on last month's pace."
  return (
    <>
      <Masked>{formatINR(Math.abs(d))}</Masked> {d > 0 ? "ahead of" : "behind"} last month at this point.
    </>
  )
}

function Figure({ label, note, children }: { label: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="bg-leaf px-4 py-4 sm:px-5">
      <p className="text-sm text-pencil">{label}</p>
      <p className="mt-1.5 text-xl sm:text-2xl">{children}</p>
      {note && <p className="mt-1 text-[12px] text-pencil">{note}</p>}
    </div>
  )
}

function SplitBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  if (!total) return <p className="text-sm text-pencil">No spending yet.</p>
  return (
    <div>
      <div className="flex h-3 gap-[2px] overflow-hidden rounded-[4px]">
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <span key={p.label} title={`${p.label}: ${formatINR(p.value)}`} style={{ flexGrow: p.value, background: p.color }} />
          ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2 text-sm">
            <span className="size-2.5 rounded-[3px]" style={{ background: p.color }} />
            <span className="text-pencil">{p.label}</span>
            <Amount value={p.value} />
            <span className="figures text-[12px] text-pencil">{Math.round((p.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Sequential, one hue: stronger = higher average spend. */
function Weekdays({ data }: { data: { label: string; total: number; days: number }[] }) {
  const avgs = data.map((d) => (d.days ? d.total / d.days : 0))
  const max = Math.max(1, ...avgs)
  return (
    <ol className="grid grid-cols-7 gap-1.5">
      {data.map((d, i) => {
        const v = avgs[i]
        const strength = v ? 0.15 + 0.75 * (v / max) : 0
        return (
          <li key={d.label} className="flex flex-col items-center gap-1.5" title={`${d.label}: ${formatINR(Math.round(v))} on an average spending day`}>
            <span
              className="grid aspect-square w-full place-items-center rounded-md"
              style={{ background: v ? `color-mix(in oklab, ${CHART.out} ${Math.round(strength * 100)}%, var(--rule))` : "var(--rule)" }}
            />
            <span className="text-[12px] text-pencil">{d.label}</span>
            <span className="figures text-[11px]">{v ? <Masked mask="••">{formatINR(Math.round(v / 100) * 100).replace("₹", "")}</Masked> : "–"}</span>
          </li>
        )
      })}
    </ol>
  )
}
