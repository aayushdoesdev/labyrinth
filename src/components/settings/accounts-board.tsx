"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { ArrowsLeftRightIcon, PlusIcon } from "@phosphor-icons/react"
import { saveAccount, setAccountArchived } from "@/actions/settings"
import { Amount, Panel } from "@/components/kit"
import { useQuickAdd } from "@/components/quick-add/context"
import { FormRow, ResponsiveSheet } from "@/components/responsive-sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Switch } from "@/components/ui/switch"
import { toPaise } from "@/lib/money"
import { cn } from "@/lib/utils"
import { SWATCHES, Swatches } from "./swatches"

type Account = {
  id: number
  name: string
  kind: "bank" | "cash" | "wallet" | "credit"
  color: string
  openingBalance: number
  includeInMain: boolean
  archived: boolean
  balance: number
}

const KIND_LABEL = { bank: "Bank account", cash: "Cash in hand", wallet: "UPI / wallet", credit: "Credit card" } as const

export function AccountsBoard({ accounts }: { accounts: Account[] }) {
  const [sheet, setSheet] = useState<{ open: boolean; account?: Account }>({ open: false })
  const { open } = useQuickAdd()
  const active = accounts.filter((a) => !a.archived)
  const archived = accounts.filter((a) => a.archived)
  const main = active.filter((a) => a.includeInMain).reduce((s, a) => s + a.balance, 0)
  const all = active.reduce((s, a) => s + a.balance, 0)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex gap-8">
          <div>
            <p className="text-sm text-pencil">Main balance</p>
            <Amount value={main} className="text-2xl" />
          </div>
          {all !== main && (
            <div>
              <p className="text-sm text-pencil">Across every account</p>
              <Amount value={all} tone="muted" className="text-2xl" />
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => open({ type: "transfer" })}>
            <ArrowsLeftRightIcon weight="bold" /> Move money
          </Button>
          <Button size="sm" onClick={() => setSheet({ open: true })}>
            <PlusIcon weight="bold" /> Add account
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {active.map((a) => (
          <button
            key={a.id}
            onClick={() => setSheet({ open: true, account: a })}
            className={cn(
              "flex flex-col gap-6 rounded-lg border border-rule bg-leaf p-5 text-left transition-colors hover:border-pencil focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              a.kind === "cash" && "border-dashed"
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2.5 font-medium">
                <span className="size-3 rounded-[3px]" style={{ background: a.color }} />
                {a.name}
              </span>
              <span className="text-[12px] text-pencil">{KIND_LABEL[a.kind]}</span>
            </span>
            <Amount value={a.balance} display tone={a.balance < 0 ? "expense" : "neutral"} className="text-4xl font-semibold [font-stretch:85%]" />
            <span className="text-[13px] text-pencil">{a.includeInMain ? "Counts in main balance" : "Kept out of main balance"}</span>
          </button>
        ))}
      </div>

      {archived.length > 0 && (
        <Panel className="p-4 sm:p-5">
          <p className="mb-2 text-sm text-pencil">Closed accounts</p>
          <ul className="flex flex-wrap gap-2">
            {archived.map((a) => (
              <li key={a.id}>
                <button onClick={() => setSheet({ open: true, account: a })} className="rounded-full border border-rule px-3 py-1.5 text-sm text-pencil hover:text-foreground">
                  {a.name}
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <ResponsiveSheet
        open={sheet.open}
        onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))}
        title={sheet.account ? `Edit ${sheet.account.name}` : "Add an account"}
        description={sheet.account ? undefined : "A bank account, UPI wallet, credit card or the cash in your pocket."}
      >
        <AccountForm key={sheet.account?.id ?? "new"} account={sheet.account} onDone={() => setSheet({ open: false })} />
      </ResponsiveSheet>
    </div>
  )
}

function AccountForm({ account, onDone }: { account?: Account; onDone: () => void }) {
  const [name, setName] = useState(account?.name ?? "")
  const [kind, setKind] = useState<Account["kind"]>(account?.kind ?? "bank")
  const [color, setColor] = useState(account?.color ?? SWATCHES[0])
  // Ask for today's balance; we back out the opening balance from it.
  const [balance, setBalance] = useState(account ? String(account.balance / 100) : "")
  const [includeInMain, setIncludeInMain] = useState(account?.includeInMain ?? true)
  const [pending, start] = useTransition()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const target = toPaise(balance || "0")
    if (Number.isNaN(target)) return void toast.error("Enter the balance as a number")
    const flows = account ? account.balance - account.openingBalance : 0
    start(async () => {
      const res = await saveAccount({ id: account?.id, name, kind, color, openingBalance: target - flows, includeInMain })
      if (!res.ok) return void toast.error(res.error)
      toast.success(account ? "Saved" : `${name} added`)
      onDone()
    })
  }

  function toggleArchive() {
    if (!account) return
    start(async () => {
      const res = await setAccountArchived({ id: account.id, archived: !account.archived })
      if (!res.ok) return void toast.error(res.error)
      toast.success(account.archived ? `${account.name} reopened` : `${account.name} closed. Its history stays in your passbook.`)
      onDone()
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 pb-4">
      <div className="grid grid-cols-2 gap-4">
        <FormRow label="Name">
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="HDFC savings" />
        </FormRow>
        <FormRow label="Type">
          <NativeSelect value={kind} onChange={(e) => setKind(e.target.value as Account["kind"])}>
            {Object.entries(KIND_LABEL).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </FormRow>
      </div>
      <FormRow
        label="Balance right now (₹)"
        hint={account ? "Changing this adjusts the starting balance; your entries stay as they are." : "Check your bank app or count your cash."}
      >
        <Input required inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0" className="figures" />
      </FormRow>
      <div>
        <span className="figures mb-2 block text-xs text-pencil">Colour</span>
        <Swatches value={color} onChange={setColor} />
      </div>
      <label className="flex items-center justify-between gap-4 rounded-md border border-rule px-3 py-2.5">
        <span className="text-sm">
          <span className="block font-medium">Count in main balance</span>
          <span className="block text-[13px] text-pencil">Turn off for money you don&rsquo;t want to spend, like an emergency fund.</span>
        </span>
        <Switch checked={includeInMain} onCheckedChange={setIncludeInMain} />
      </label>
      <div className="flex items-center justify-between gap-2 pt-2">
        {account ? (
          <Button type="button" variant={account.archived ? "secondary" : "destructive"} size="sm" onClick={toggleArchive} disabled={pending}>
            {account.archived ? "Reopen account" : "Close account"}
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={pending}>
          {account ? "Save changes" : "Add account"}
        </Button>
      </div>
    </form>
  )
}
