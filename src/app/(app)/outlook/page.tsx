import { Suspense } from "react"
import { PageHeader } from "@/components/kit"
import { OutlookView } from "@/components/outlook/outlook-view"
import { Skeleton } from "@/components/ui/skeleton"
import { getAccounts, getCategories, getGoals, getOutlook, getPlanned } from "@/lib/data"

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
  const [{ today, main, to, events, usual }, planned, goals, accounts, categories] = await Promise.all([
    getOutlook(MONTHS),
    getPlanned(),
    getGoals(),
    getAccounts(),
    getCategories(),
  ])
  const open = accounts.filter((a) => !a.archived)
  return (
    <OutlookView
      today={today}
      main={main}
      to={to}
      events={events}
      usual={usual}
      planned={planned.map((t) => ({
        id: t.id,
        type: t.type,
        status: t.status,
        amount: t.amount,
        accountId: t.accountId,
        toAccountId: t.toAccountId,
        categoryId: t.categoryId,
        note: t.note,
        date: t.date,
      }))}
      goals={goals.map((g) => ({
        id: g.id,
        name: g.name,
        target: g.target,
        targetDate: g.targetDate,
        saved: g.saved,
        accountId: g.accountId,
        categoryId: g.categoryId,
        done: g.done,
      }))}
      accounts={open.map(({ id, name }) => ({ id, name }))}
      categories={categories.filter((c) => c.kind === "expense" && !c.archived).map(({ id, name }) => ({ id, name }))}
      defaultAccountId={(open.find((a) => a.includeInMain) ?? open[0])?.id}
    />
  )
}
