"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { deleteGoal, saveGoal } from "@/actions/goals"
import { FormRow } from "@/components/responsive-sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { addMonths, todayIST } from "@/lib/dates"
import { toPaise } from "@/lib/money"

export type GoalFormValue = {
  id: number
  name: string
  target: number
  targetDate: string
  saved: number
  accountId: number
  categoryId: number | null
}

type Option = { id: number; name: string }

export function GoalForm({
  goal,
  accounts,
  categories,
  onDone,
}: {
  goal?: GoalFormValue
  accounts: Option[]
  categories: Option[]
  onDone: () => void
}) {
  const [name, setName] = useState(goal?.name ?? "")
  const [target, setTarget] = useState(goal ? String(goal.target / 100) : "")
  const [saved, setSaved] = useState(goal ? String(goal.saved / 100) : "0")
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? addMonths(todayIST(), 3))
  const [accountId, setAccountId] = useState(goal?.accountId ?? accounts[0]?.id)
  const [categoryId, setCategoryId] = useState<number | null>(goal?.categoryId ?? null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [pending, start] = useTransition()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    start(async () => {
      const res = await saveGoal({
        id: goal?.id,
        name,
        target: toPaise(target || "0"),
        saved: toPaise(saved || "0"),
        targetDate,
        accountId,
        categoryId,
      })
      if (!res.ok) return void toast.error(res.error)
      toast.success(goal ? "Saved" : `${name} added to your goals`)
      onDone()
    })
  }

  function remove() {
    if (!goal) return
    if (!confirmDelete) return setConfirmDelete(true)
    start(async () => {
      const res = await deleteGoal(goal.id)
      if (!res.ok) return void toast.error(res.error)
      toast.success(`Deleted ${goal.name}`)
      onDone()
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 pb-4">
      <div className="grid grid-cols-[1fr_9rem] gap-4">
        <FormRow label="What you're saving for">
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Guitar, Goa trip, new laptop" />
        </FormRow>
        <FormRow label="Costs (₹)">
          <Input required inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="20000" className="figures" />
        </FormRow>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <FormRow label="Buy it by" hint="It shows in your forecast on this day.">
          <Input type="date" required value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="figures" />
        </FormRow>
        <FormRow label="Already put aside (₹)" hint="It stays in your balance.">
          <Input inputMode="decimal" value={saved} onChange={(e) => setSaved(e.target.value)} className="figures" />
        </FormRow>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <FormRow label="Paid from">
          <NativeSelect value={accountId} onChange={(e) => setAccountId(Number(e.target.value))}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </NativeSelect>
        </FormRow>
        <FormRow label="Category">
          <NativeSelect value={categoryId ?? ""} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">None</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </FormRow>
      </div>
      <div className="flex items-center justify-between gap-2 pt-2">
        {goal ? (
          <Button type="button" variant="destructive" size="sm" onClick={remove} disabled={pending}>
            {confirmDelete ? "Tap again to delete" : "Delete"}
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={pending}>
          {goal ? "Save changes" : "Add goal"}
        </Button>
      </div>
    </form>
  )
}
