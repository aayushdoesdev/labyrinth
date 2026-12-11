import { Suspense } from "react"
import { PinPad } from "./pin-pad"

export const metadata = { title: "Unlock" }

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-10">
      <Suspense fallback={<PinPad next="/" />}>
        <WithNext searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function WithNext({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const next = (await searchParams).next
  return <PinPad next={typeof next === "string" ? next : "/"} />
}
