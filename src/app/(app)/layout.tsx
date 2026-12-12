import { Suspense } from "react"
import { BottomBar, Rail, TopBar } from "@/components/shell/nav"
import { QuickAddProvider } from "@/components/quick-add/context"
import { QuickAddSheet } from "@/components/quick-add/quick-add-sheet"
import { getAccounts, getCategories, getIsDemo } from "@/lib/data"

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <QuickAddProvider>
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <Rail />
        <div className="min-w-0">
          <Suspense>
            <DemoStrip />
          </Suspense>
          <TopBar />
          <main className="mx-auto w-full max-w-[84rem] px-4 pb-28 sm:px-6 lg:px-10 lg:pb-16">{children}</main>
        </div>
      </div>
      <BottomBar />
      <Suspense>
        <QuickAddMount />
      </Suspense>
    </QuickAddProvider>
  )
}

async function QuickAddMount() {
  const [accounts, categories] = await Promise.all([getAccounts(), getCategories()])
  return (
    <QuickAddSheet
      accounts={accounts.map(({ id, name, kind, color, archived }) => ({ id, name, kind, color, archived }))}
      categories={categories.filter((c) => !c.archived).map(({ id, name, kind, color, icon }) => ({ id, name, kind, color, icon }))}
    />
  )
}

/** A quiet reminder, on every page, that this is the demo account and not real money. */
async function DemoStrip() {
  if (!(await getIsDemo())) return null
  return (
    <div className="border-b border-due/30 bg-due/10 px-4 py-1.5 text-center text-[12px] text-due">
      Demo account. Every figure here is sample data.
    </div>
  )
}
