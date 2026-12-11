"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { deleteRule, saveRule } from "@/actions/plan"
import { FormRow } from "@/components/responsive-sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { todayIST } from "@/lib/dates"
import { toPaise } from "@/lib/money"
import { cn } from "@/lib/utils"

export type RuleFormValue = {
  id: number
  name: string
  type: "expense" | "income"
  amount: number
  accountId: number
  categoryId: number | null
  frequency: "weekly" | "monthly" | "yearly"
  interval: number
  startDate: string
  endDate: string | null
  totalInstallments: number | null
  installmentsPaidBefore: number
}

type Option = { id: number; name: string }
type CatOption = Option & { kind: "expense" | "income" }

export function RuleForm({
  rule,
  accounts,
  categories,
  onDone,
}: {
  rule?: RuleFormValue
  accounts: Option[]
  categories: CatOption[]
  onDone: () => void
}) {
  const [type, setType] = useState<"expense" | "income">(rule?.type ?? "expense")
  const [name, setName] = useState(rule?.name ?? "")
  const [amount, setAmount] = useState(rule ? String(rule.amount / 100) : "")
  const [frequency, setFrequency] = useState(rule?.frequency ?? "monthly")
  const [interval, setInterval] = useState(String(rule?.interval ?? 1))
  const [startDate, setStartDate] = useState(rule?.startDate ?? todayIST())
  const [ends, setEnds] = useState<"never" | "date" | "count">(rule?.totalInstallments ? "count" : rule?.endDate ? "date" : "never")
  const [endDate, setEndDate] = useState(rule?.endDate ?? "")
  const [total, setTotal] = useState(rule?.totalInstallments ? String(rule.totalInstallments) : "")
  const [paidBefore, setPaidBefore] = useState(String(rule?.installmentsPaidBefore ?? 0))
  const [accountId, setAccountId] = useState(rule?.accountId ?? accounts[0]?.id)
  const [categoryId, setCategoryId] = useState<number | null>(rule?.categoryId ?? null)
  const [pending, start] = useTransition()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const unit = { weekly: "weeks", monthly: "months", yearly: "years" }[frequency]

  function submit(e: React.FormEvent) {
    e.preventDefault()
    start(async () => {
      const res = await saveRule({
        id: rule?.id,
        name,
        type,
        amount: toPaise(amount || "0"),
        accountId,
        categoryId,
        frequency,
        interval: Number(interval) || 1,
        startDate,
        endDate: ends === "date" ? endDate || null : null,
        totalInstallments: ends === "count" ? Number(total) || null : null,
        installmentsPaidBefore: ends === "count" ? Number(paidBefore) || 0 : 0,
      })
      if (!res.ok) return void toast.error(res.error)
      toast.success(rule ? "Saved" : `${name} added to your plan`)
      onDone()
    })
  }

  function remove() {
    if (!rule) return
    if (!confirmDelete) return setConfirmDelete(true)
    start(async () => {
      const res = await deleteRule(rule.id)
      if (!res.ok) return void toast.error(res.error)
      toast.success(`Deleted ${rule.name}. Past payments stay in your passbook.`)
      onDone()
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 pb-4">
      <div role="radiogroup" aria-label="Money in or out" className="grid grid-cols-2 gap-1 rounded-md bg-secondary p-1">
        {(["expense", "income"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={type === k}
            onClick={() => {
              setType(k)
              setCategoryId(null)
            }}
            className={cn("h-9 rounded-[5px] text-sm font-medium text-pencil", type === k && "bg-background text-foreground shadow-[inset_0_0_0_1px_var(--rule)]")}
          >
            {k === "expense" ? "I pay" : "I receive"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[1fr_9rem] gap-4">
        <FormRow label="Name">
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder={type === "expense" ? "Claude Pro, Bike EMI, Rent" : "Salary"} />
        </FormRow>
        <FormRow label="Amount (₹)">
          <Input required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className="figures" />
        </FormRow>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <FormRow label="Repeats">
          <NativeSelect value={frequency} onChange={(e) => setFrequency(e.target.value as typeof frequency)}>
            <option value="monthly">Monthly</option>
            <option value="weekly">Weekly</option>
            <option value="yearly">Yearly</option>
          </NativeSelect>
        </FormRow>
        <FormRow label={`Every how many ${unit}`}>
          <Input inputMode="numeric" value={interval} onChange={(e) => setInterval(e.target.value.replace(/\D/g, ""))} className="figures" />
        </FormRow>
      </div>

      <FormRow label="Next payment date" hint="The first one this app should track. Later ones follow on the same day.">
        <Input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className="figures" />
      </FormRow>

      <FormRow label="Ends">
        <NativeSelect value={ends} onChange={(e) => setEnds(e.target.value as typeof ends)}>
          <option value="never">Never (subscription, salary)</option>
          <option value="count">After a number of payments (EMI, loan)</option>
          <option value="date">On a date</option>
        </NativeSelect>
      </FormRow>
      {ends === "count" && (
        <div className="grid grid-cols-2 gap-4">
          <FormRow label="Total payments">
            <Input inputMode="numeric" required value={total} onChange={(e) => setTotal(e.target.value.replace(/\D/g, ""))} placeholder="24" className="figures" />
          </FormRow>
          <FormRow label="Already paid" hint="Before the date above.">
            <Input inputMode="numeric" value={paidBefore} onChange={(e) => setPaidBefore(e.target.value.replace(/\D/g, ""))} className="figures" />
          </FormRow>
        </div>
      )}
      {ends === "date" && (
        <FormRow label="Last payment on or before">
          <Input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} className="figures" />
        </FormRow>
      )}

      <div className="grid grid-cols-2 gap-4">
        <FormRow label={type === "expense" ? "Paid from" : "Paid into"}>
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
            {categories
              .filter((c) => c.kind === type)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </NativeSelect>
        </FormRow>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2">
        {rule ? (
          <Button type="button" variant="destructive" size="sm" onClick={remove} disabled={pending}>
            {confirmDelete ? "Tap again to delete" : "Delete"}
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={pending}>
          {rule ? "Save changes" : "Add to plan"}
        </Button>
      </div>
    </form>
  )
}
