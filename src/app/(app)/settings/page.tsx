import { Suspense } from "react"
import { DownloadSimpleIcon, LockSimpleIcon } from "@phosphor-icons/react/ssr"
import { logout } from "@/actions/auth"
import { PageHeader, Panel, PanelHeader } from "@/components/kit"
import { CategoriesBoard } from "@/components/settings/categories-board"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getCategories, getMonthSummary } from "@/lib/data"

export const metadata = { title: "Settings" }

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="flex flex-col gap-5">
        <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
          <Categories />
        </Suspense>
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel>
            <PanelHeader title="Your data" hint="Every posted entry as a spreadsheet-friendly CSV." />
            <div className="px-4 pb-5 sm:px-5">
              <Button asChild variant="outline" size="sm">
                <a href="/api/export" download>
                  <DownloadSimpleIcon /> Download everything
                </a>
              </Button>
            </div>
          </Panel>
          <Panel>
            <PanelHeader
              title="PIN and lock"
              hint="To change your PIN, run npm run hash-pin with the new PIN and replace APP_PIN_HASH in your environment."
            />
            <form action={logout} className="px-4 pb-5 sm:px-5">
              <Button variant="outline" size="sm">
                <LockSimpleIcon /> Lock now
              </Button>
            </form>
          </Panel>
        </div>
      </div>
    </>
  )
}

async function Categories() {
  const [categories, month] = await Promise.all([getCategories(), getMonthSummary()])
  const spent = new Map<number, number>()
  for (const t of month.transactions) if (t.type === "expense" && t.categoryId) spent.set(t.categoryId, (spent.get(t.categoryId) ?? 0) + t.amount)
  return (
    <CategoriesBoard
      categories={categories
        .filter((c) => !c.archived)
        .map(({ id, name, kind, color, icon, monthlyBudget }) => ({ id, name, kind, color, icon, monthlyBudget, spent: spent.get(id) ?? 0 }))}
    />
  )
}
