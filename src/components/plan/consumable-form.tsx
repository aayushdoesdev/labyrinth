"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { deleteConsumable, saveConsumable } from "@/actions/plan"
import { FormRow } from "@/components/responsive-sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Switch } from "@/components/ui/switch"
import { formatINR, toPaise } from "@/lib/money"

export type ConsumableFormValue = {
  id: number
  name: string
  unit: string
  unitsPerPack: number
  packCost: number
  unitsPerDay: number
  unitsLeftNow: number
  reorderLeadDays: number
  accountId: number
  categoryId: number | null
}

type Option = { id: number; name: string }

export function ConsumableForm({
  value,
  accounts,
  categories,
  onDone,
}: {
  value?: ConsumableFormValue
  accounts: Option[]
  categories: Option[]
  onDone: () => void
}) {
  const [name, setName] = useState(value?.name ?? "")
  const [unit, setUnit] = useState(value?.unit ?? "scoop")
  const [perPack, setPerPack] = useState(value ? String(value.unitsPerPack) : "")
  const [cost, setCost] = useState(value ? String(value.packCost / 100) : "")
  // Usage as "N per day / per week" — people think in habits, not decimals.
  const initialWeekly = value ? Math.round(value.unitsPerDay * 7 * 10) / 10 : 7
  const [usage, setUsage] = useState(String(value ? (Number.isInteger(value.unitsPerDay) ? value.unitsPerDay : initialWeekly) : 1))
  const [per, setPer] = useState<"day" | "week">(value && !Number.isInteger(value.unitsPerDay) ? "week" : "day")
  const [left, setLeft] = useState(value ? String(Math.round(value.unitsLeftNow * 10) / 10) : "")
  const [lead, setLead] = useState(String(value?.reorderLeadDays ?? 3))
  const [accountId, setAccountId] = useState(value?.accountId ?? accounts[0]?.id)
  const [categoryId, setCategoryId] = useState<number | null>(value?.categoryId ?? null)
  const [logPurchase, setLogPurchase] = useState(false)
  const [pending, start] = useTransition()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const unitsPerDay = (Number(usage) || 0) / (per === "week" ? 7 : 1)
  const perUnit = Number(perPack) > 0 ? toPaise(cost || "0") / Number(perPack) : 0
  const days = unitsPerDay > 0 && Number(perPack) > 0 ? Number(perPack) / unitsPerDay : 0

  function submit(e: React.FormEvent) {
    e.preventDefault()
    start(async () => {
      const res = await saveConsumable({
        id: value?.id,
        name,
        unit: unit.trim() || "serving",
        unitsPerPack: Number(perPack),
        packCost: toPaise(cost || "0"),
        unitsPerDay,
        unitsLeft: left === "" ? Number(perPack) : Number(left),
        reorderLeadDays: Number(lead) || 0,
        accountId,
        categoryId,
        logPurchase,
      })
      if (!res.ok) return void toast.error(res.error)
      toast.success(value ? "Saved" : `Tracking ${name}`)
      onDone()
    })
  }

  function remove() {
    if (!value) return
    if (!confirmDelete) return setConfirmDelete(true)
    start(async () => {
      const res = await deleteConsumable(value.id)
      if (!res.ok) return void toast.error(res.error)
      toast.success(`Stopped tracking ${value.name}`)
      onDone()
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 pb-4">
      <div className="grid grid-cols-[1fr_7rem] gap-4">
        <FormRow label="What is it">
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Whey protein 1 kg" />
        </FormRow>
        <FormRow label="Unit">
          <Input required value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="scoop" />
        </FormRow>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <FormRow label={`${cap(unit || "unit")}s in a pack`}>
          <Input required inputMode="decimal" value={perPack} onChange={(e) => setPerPack(e.target.value)} placeholder="27" className="figures" />
        </FormRow>
        <FormRow label="Pack price (₹)">
          <Input required inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="2700" className="figures" />
        </FormRow>
      </div>
      <div className="grid grid-cols-[1fr_8rem] gap-4">
        <FormRow label={`How many ${unit || "unit"}s you use`}>
          <Input required inputMode="decimal" value={usage} onChange={(e) => setUsage(e.target.value)} className="figures" />
        </FormRow>
        <FormRow label="Per">
          <NativeSelect value={per} onChange={(e) => setPer(e.target.value as "day" | "week")}>
            <option value="day">day</option>
            <option value="week">week</option>
          </NativeSelect>
        </FormRow>
      </div>

      {perUnit > 0 && days > 0 && (
        <p className="ruled rounded-md px-3 py-2.5 text-sm leading-[32px]">
          That&rsquo;s <b className="figures font-medium">{formatINR(Math.round(perUnit))}</b> a {unit || "unit"}, one pack lasts{" "}
          <b className="figures font-medium">{Math.round(days)} days</b>, and it costs about{" "}
          <b className="figures font-medium">{formatINR(Math.round(perUnit * unitsPerDay * (365 / 12)))}</b> a month.
        </p>
      )}

      <div className="grid grid-cols-2 gap-4">
        <FormRow label={`${cap(unit || "unit")}s left right now`} hint="Leave empty for a full pack.">
          <Input inputMode="decimal" value={left} onChange={(e) => setLeft(e.target.value)} placeholder={perPack || "27"} className="figures" />
        </FormRow>
        <FormRow label="Remind me (days before)">
          <Input inputMode="numeric" value={lead} onChange={(e) => setLead(e.target.value.replace(/\D/g, ""))} className="figures" />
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
      {!value && (
        <label className="flex items-center justify-between gap-4 rounded-md border border-rule px-3 py-2.5">
          <span className="text-sm">
            <span className="block font-medium">I just bought this pack</span>
            <span className="block text-[13px] text-pencil">Also add the pack price as today&rsquo;s expense.</span>
          </span>
          <Switch checked={logPurchase} onCheckedChange={setLogPurchase} />
        </label>
      )}
      <div className="flex items-center justify-between gap-2 pt-2">
        {value ? (
          <Button type="button" variant="destructive" size="sm" onClick={remove} disabled={pending}>
            {confirmDelete ? "Tap again to delete" : "Stop tracking"}
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={pending}>
          {value ? "Save changes" : "Start tracking"}
        </Button>
      </div>
    </form>
  )
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
