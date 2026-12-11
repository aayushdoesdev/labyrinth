import { Suspense } from "react"
import { BottomBar, Rail, TopBar } from "@/components/shell/nav"
import { QuickAddProvider } from "@/components/quick-add/context"
import { QuickAddSheet } from "@/components/quick-add/quick-add-sheet"
import { getAccounts, getCategories } from "@/lib/data"

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <QuickAddProvider>
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <Rail />
        <div className="min-w-0">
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
