import { Suspense } from "react"
import { PageHeader } from "@/components/kit"
import { AccountsBoard } from "@/components/settings/accounts-board"
import { Skeleton } from "@/components/ui/skeleton"
import { getAccounts } from "@/lib/data"

export const metadata = { title: "Accounts" }

export default function AccountsPage() {
  return (
    <>
      <PageHeader title="Accounts" />
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
        <Accounts />
      </Suspense>
    </>
  )
}

async function Accounts() {
  return <AccountsBoard accounts={await getAccounts()} />
}
