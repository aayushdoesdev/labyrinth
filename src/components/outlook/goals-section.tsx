"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { CheckCircleIcon, PencilSimpleIcon, PlusIcon, WarningIcon } from "@phosphor-icons/react"
import { addToGoal, completeGoal } from "@/actions/goals"
import { Amount, EmptyState, Panel, PanelHeader } from "@/components/kit"
import { GoalForm, type GoalFormValue } from "@/components/outlook/goal-form"
import { FormRow, ResponsiveSheet } from "@/components/responsive-sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatDay, relativeDay, type Day } from "@/lib/dates"
import type { GoalStatus } from "@/lib/goals"
import { toPaise } from "@/lib/money"
import { cn } from "@/lib/utils"

export type GoalView = GoalFormValue & { done: boolean; status: GoalStatus }
type Option = { id: number; name: string }

type Sheet = { kind: "form"; goal?: GoalFormValue } | { kind: "add"; goal: GoalView } | { kind: "bought"; goal: GoalView } | null

export function GoalsSection({
  goals,
  today,
  accounts,
  categories,
}: {
  goals: GoalView[]
  today: Day
  accounts: Option[]
  categories: Option[]
}) {
  const [sheet, setSheet] = useState<Sheet>(null)
  const open = goals.filter((g) => !g.done)
  const done = goals.filter((g) => g.done)
  const close = () => setSheet(null)

  return (
    <Panel>
      <PanelHeader
        title="Goals"
        hint="Things you're saving up for. Each one shows in the forecast on its date, so you can see whether you'll afford it."
        action={
          <Button variant="outline" size="sm" onClick={() => setSheet({ kind: "form" })}>
            <PlusIcon /> New goal
          </Button>
        }
      />
      {open.length ? (
        <div className="grid grid-cols-1 border-t border-rule sm:grid-cols-2 xl:grid-cols-3">
          {open.map((g) => (
            <GoalCard key={g.id} g={g} today={today} onEdit={() => setSheet({ kind: "form", goal: g })} onAdd={() => setSheet({ kind: "add", goal: g })} onBought={() => setSheet({ kind: "bought", goal: g })} />
          ))}
        </div>
      ) : (
        <EmptyState title="No goals yet." className="mx-4 mb-4 sm:mx-5">
          Add something you&rsquo;re saving for, like a ₹20,000 guitar by February, and see how much to put aside each month.
        </EmptyState>
      )}
      {done.length > 0 && (
        <p className="border-t border-rule px-4 py-3 text-[13px] text-pencil sm:px-5">
          Done:{" "}
          {done.map((g, i) => (
            <span key={g.id}>
              {i > 0 && ", "}
              <button type="button" className="text-foreground underline decoration-rule underline-offset-4 hover:decoration-pencil" onClick={() => setSheet({ kind: "form", goal: g })}>
                {g.name}
              </button>
            </span>
          ))}
        </p>
      )}

      <ResponsiveSheet open={sheet?.kind === "form"} onOpenChange={(o) => !o && close()} title={sheet?.kind === "form" && sheet.goal ? "Edit goal" : "New goal"}>
        {sheet?.kind === "form" && <GoalForm key={sheet.goal?.id ?? "new"} goal={sheet.goal} accounts={accounts} categories={categories} onDone={close} />}
      </ResponsiveSheet>
      <ResponsiveSheet open={sheet?.kind === "add"} onOpenChange={(o) => !o && close()} title={sheet?.kind === "add" ? `Put money aside for ${sheet.goal.name}` : "Put money aside"} description="It stays in your balance, marked for this goal.">
        {sheet?.kind === "add" && <AddMoneyForm goal={sheet.goal} onDone={close} />}
      </ResponsiveSheet>
      <ResponsiveSheet open={sheet?.kind === "bought"} onOpenChange={(o) => !o && close()} title={sheet?.kind === "bought" ? `Bought ${sheet.goal.name}?` : "Bought it?"} description="This logs the expense today and marks the goal as done.">
        {sheet?.kind === "bought" && <BoughtForm goal={sheet.goal} onDone={close} />}
      </ResponsiveSheet>
    </Panel>
  )
}

function GoalCard({ g, today, onEdit, onAdd, onBought }: { g: GoalView; today: Day; onEdit: () => void; onAdd: () => void; onBought: () => void }) {
  const s = g.status
  return (
    <div
      className={cn(
        "flex flex-col gap-3 border-rule px-4 py-4 sm:px-5",
        // Lines between cards: below every row after the first, and between columns.
        "[&:not(:first-child)]:border-t sm:[&:nth-child(2)]:border-t-0 sm:even:border-l xl:[&:nth-child(3)]:border-t-0 xl:even:border-l-0 xl:[&:not(:nth-child(3n+1))]:border-l"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{g.name}</p>
          <p className={cn("mt-0.5 text-[13px]", s.overdue ? "text-due" : "text-pencil")}>
            by {formatDay(g.targetDate, { day: "numeric", month: "short", year: "numeric" })} · {relativeDay(g.targetDate, today)}
          </p>
        </div>
        <button type="button" onClick={onEdit} aria-label={`Edit ${g.name}`} className="grid size-8 shrink-0 place-items-center rounded-md text-pencil hover:text-foreground">
          <PencilSimpleIcon className="size-4" />
        </button>
      </div>

      <div>
        <div className="h-1.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={s.percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${s.percent}% saved`}>
          <div className="h-full rounded-full bg-credit transition-[width]" style={{ width: `${s.percent}%` }} />
        </div>
        <p className="mt-1.5 flex justify-between text-[13px] text-pencil">
          <span>
            <Amount value={g.saved} className="text-foreground" /> of <Amount value={g.target} tone="muted" />
          </span>
          <span className="figures">{s.percent}%</span>
        </p>
      </div>

      <p className="text-[13px] text-pencil">
        {s.remaining === 0 ? (
          "All saved. Mark it bought when you get it."
        ) : s.overdue ? (
          <>
            <Amount value={s.remaining} className="text-foreground" /> still to put aside, and the date has passed.
          </>
        ) : (
          <>
            Put aside <Amount value={s.perMonth} className="text-foreground" /> a month to get there
            {s.monthsLeft > 1 ? ` in ${s.monthsLeft} months` : " this month"}.
          </>
        )}
      </p>

      <p
        className={cn(
          "flex items-start gap-1.5 text-[13px]",
          s.check === "covered" ? "text-credit" : s.check === "short" ? "text-debit" : "text-pencil"
        )}
      >
        {s.check === "covered" && <CheckCircleIcon weight="fill" className="mt-0.5 size-4 shrink-0" />}
        {s.check === "short" && <WarningIcon weight="fill" className="mt-0.5 size-4 shrink-0" />}
        <span>
          {s.check === "covered" && "Your forecast covers it without dipping below zero."}
          {s.check === "short" && (
            <>
              You&rsquo;d be <Amount value={s.shortBy} tone="expense" /> short on {formatDay(s.shortOn!, { day: "numeric", month: "short" })}.
            </>
          )}
          {s.check === "beyond" && "Past the 6 months shown, so it can't be checked yet."}
        </span>
      </p>

      <div className="mt-auto flex gap-2 pt-1">
        <Button variant="outline" size="sm" onClick={onAdd} disabled={s.remaining === 0}>
          Put money aside
        </Button>
        <Button variant="outline" size="sm" onClick={onBought}>
          Bought it
        </Button>
      </div>
    </div>
  )
}

function AddMoneyForm({ goal, onDone }: { goal: GoalView; onDone: () => void }) {
  const [amount, setAmount] = useState(goal.status.perMonth ? String(goal.status.perMonth / 100) : "")
  const [pending, start] = useTransition()
  function go(sign: 1 | -1) {
    const paise = toPaise(amount || "0")
    if (!(paise > 0)) return void toast.error("Enter an amount above ₹0")
    start(async () => {
      const res = await addToGoal({ id: goal.id, amount: sign * paise })
      if (!res.ok) return void toast.error(res.error)
      toast.success(sign > 0 ? "Put aside" : "Taken back")
      onDone()
    })
  }
  return (
    <form
      className="flex flex-col gap-5 pb-4"
      onSubmit={(e) => {
        e.preventDefault()
        go(1)
      }}
    >
      <FormRow label="Amount (₹)" hint={goal.status.perMonth ? "Filled in with this month's share." : undefined}>
        <Input autoFocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="figures" />
      </FormRow>
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="sm" disabled={pending || goal.saved === 0} onClick={() => go(-1)}>
          Take it back
        </Button>
        <Button type="submit" disabled={pending}>
          Put aside
        </Button>
      </div>
    </form>
  )
}

function BoughtForm({ goal, onDone }: { goal: GoalView; onDone: () => void }) {
  const [amount, setAmount] = useState(String(goal.target / 100))
  const [pending, start] = useTransition()
  return (
    <form
      className="flex flex-col gap-5 pb-4"
      onSubmit={(e) => {
        e.preventDefault()
        const paise = toPaise(amount || "0")
        if (!(paise > 0)) return void toast.error("Enter an amount above ₹0")
        start(async () => {
          const res = await completeGoal({ id: goal.id, amount: paise })
          if (!res.ok) return void toast.error(res.error)
          toast.success(`${goal.name}: done. Enjoy it.`)
          onDone()
        })
      }}
    >
      <FormRow label="What you paid (₹)">
        <Input autoFocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="figures" />
      </FormRow>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          Log it and finish the goal
        </Button>
      </div>
    </form>
  )
}
