"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { FloppyDiskIcon, XIcon } from "@phosphor-icons/react"
import { saveTransaction } from "@/actions/transactions"
import { Amount, Panel, PanelHeader } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { addDays, formatDay, formatMonth, type Day } from "@/lib/dates"
import { toPaise } from "@/lib/money"
import { cn } from "@/lib/utils"

export type Trial = { id: number; name: string; amount: number; date: Day; type: "expense" | "income" }

export type TrialComparison = {
  endMonth: string
  end: number
  baseEnd: number
  lowest: { date: Day; balance: number }
  baseLowest: { date: Day; balance: number }
}

/**
 * Try a purchase (or extra income) without saving it: every number on the page
 * updates straight away. Keep it as a plan with one tap, or throw it away.
 */
export function TryPanel({
  today,
  trials,
  onAdd,
  onRemove,
  onClose,
  accountId,
  comparison,
}: {
  today: Day
  trials: Trial[]
  onAdd: (t: Omit<Trial, "id">) => void
  onRemove: (id: number) => void
  onClose: () => void
  accountId: number | undefined
  comparison: TrialComparison
}) {
  const [type, setType] = useState<"expense" | "income">("expense")
  const [name, setName] = useState("")
  const [amount, setAmount] = useState("")
  const [date, setDate] = useState(addDays(today, 30))
  const [pending, start] = useTransition()
  const paise = toPaise(amount || "0")

  function add(e: React.FormEvent) {
    e.preventDefault()
    if (!(paise > 0)) return void toast.error("Enter an amount above ₹0")
    if (date <= today) return void toast.error("Pick a day after today")
    onAdd({ type, name: name.trim() || (type === "expense" ? "Purchase" : "Extra income"), amount: paise, date })
    setName("")
    setAmount("")
  }

  function keep(t: Trial) {
    if (!accountId) return void toast.error("Add an account first")
    start(async () => {
      const res = await saveTransaction({ type: t.type, status: "planned", amount: t.amount, accountId, date: t.date, note: t.name })
      if (!res.ok) return void toast.error(res.error)
      onRemove(t.id)
      toast.success(`${t.name} saved as a plan`)
    })
  }

  const diff = comparison.end - comparison.baseEnd
  const short = comparison.lowest.balance < 0

  return (
    <Panel className="border-due/40">
      <PanelHeader
        title="Try a purchase"
        hint="Nothing here is saved until you keep it. Every number on this page updates as you try things."
        action={
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-md text-pencil hover:text-foreground">
            <XIcon className="size-4" />
          </button>
        }
      />
      <form onSubmit={add} className="grid grid-cols-2 gap-3 px-4 pb-4 sm:grid-cols-[auto_1fr_8rem_10rem_auto] sm:items-end sm:px-5">
        <div role="radiogroup" aria-label="Money in or out" className="col-span-2 grid grid-cols-2 gap-1 rounded-md bg-secondary p-1 sm:col-span-1">
          {(["expense", "income"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={type === k}
              onClick={() => setType(k)}
              className={cn("h-8 rounded-[5px] px-3 text-sm font-medium text-pencil", type === k && "bg-background text-foreground shadow-[inset_0_0_0_1px_var(--rule)]")}
            >
              {k === "expense" ? "Out" : "In"}
            </button>
          ))}
        </div>
        <Input aria-label="What is it" value={name} onChange={(e) => setName(e.target.value)} placeholder={type === "expense" ? "Guitar" : "Bonus"} className="col-span-2 sm:col-span-1" />
        <Input aria-label="Amount in rupees" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="₹ 20000" className="figures" />
        <Input aria-label="When" type="date" value={date} min={addDays(today, 1)} onChange={(e) => e.target.value && setDate(e.target.value)} className="figures" />
        <Button type="submit" className="col-span-2 sm:col-span-1">
          Try it
        </Button>
      </form>

      {trials.length > 0 && (
        <>
          <ul className="flex flex-col divide-y divide-rule/70 border-t border-rule">
            {trials.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm sm:px-5">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="figures w-12 shrink-0 text-[12px] text-pencil">{formatDay(t.date, { day: "numeric", month: "short" })}</span>
                  <span className="truncate">{t.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <Amount value={t.type === "expense" ? -t.amount : t.amount} tone={t.type === "expense" ? "expense" : "income"} sign="always" className="mr-2" />
                  <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => keep(t)}>
                    <FloppyDiskIcon /> Keep as plan
                  </Button>
                  <button type="button" onClick={() => onRemove(t.id)} aria-label={`Remove ${t.name}`} className="grid size-8 place-items-center rounded-md text-pencil hover:text-foreground">
                    <XIcon className="size-4" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <p className={cn("border-t border-rule px-4 py-3 text-sm sm:px-5", short ? "text-debit" : "text-pencil")}>
            With {trials.length === 1 ? "this" : "these"}, {formatMonth(comparison.endMonth, true).split(" ")[0]} ends at{" "}
            <Amount value={comparison.end} tone={comparison.end < 0 ? "expense" : "neutral"} /> (
            <Amount value={diff} tone={diff >= 0 ? "income" : "expense"} sign="always" /> compared with now).{" "}
            {short ? (
              <>
                You&rsquo;d run short on {formatDay(comparison.lowest.date, { day: "numeric", month: "long" })}, at{" "}
                <Amount value={comparison.lowest.balance} tone="expense" />.
              </>
            ) : (
              <>
                Your lowest point would be <Amount value={comparison.lowest.balance} className="text-foreground" /> on{" "}
                {formatDay(comparison.lowest.date, { day: "numeric", month: "short" })}.
              </>
            )}
          </p>
        </>
      )}
    </Panel>
  )
}
