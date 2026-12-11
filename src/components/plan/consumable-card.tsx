"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { PackageIcon, PencilSimpleIcon, ScalesIcon } from "@phosphor-icons/react"
import { recountConsumable, restockConsumable } from "@/actions/plan"
import { Amount } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { formatDay } from "@/lib/dates"
import { formatINR } from "@/lib/money"
import { cn } from "@/lib/utils"

export type ConsumableCardData = {
  id: number
  name: string
  unit: string
  unitsPerPack: number
  packCost: number
  active: boolean
  status: {
    unitsLeft: number
    fractionLeft: number
    runOut: string | null
    buyOn: string | null
    daysLeft: number | null
    level: "ok" | "soon" | "out"
    perUnit: number
    perDay: number
    perMonth: number
    daysPerPack: number
  }
}

const plural = (n: number, unit: string) => `${fmtUnits(n)} ${unit}${Math.abs(n - 1) < 0.01 ? "" : "s"}`
const fmtUnits = (n: number) => (Number.isInteger(Math.round(n * 10) / 10) ? String(Math.round(n)) : n.toFixed(1))

export function ConsumableCard({
  c,
  compact = false,
  onEdit,
}: {
  c: ConsumableCardData
  compact?: boolean
  onEdit?: () => void
}) {
  const [pending, start] = useTransition()
  const s = c.status
  const levelColor = s.level === "out" ? "bg-debit" : s.level === "soon" ? "bg-due" : "bg-foreground"

  function restock() {
    start(async () => {
      const res = await restockConsumable({ id: c.id })
      if (!res.ok) return void toast.error(res.error)
      toast.success(`Restocked ${c.name}`, { description: `${formatINR(c.packCost)} added to expenses` })
    })
  }

  return (
    <div className={cn("flex flex-col gap-3", pending && "opacity-50")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{c.name}</p>
          <p className="text-[13px] text-pencil">
            <Amount value={Math.round(s.perUnit)} tone="muted" /> a {c.unit}
            {!compact && (
              <>
                , about <Amount value={Math.round(s.perMonth)} tone="muted" /> a month
              </>
            )}
          </p>
        </div>
        {!compact && onEdit && (
          <Button size="icon-sm" variant="ghost" onClick={onEdit} aria-label={`Edit ${c.name}`}>
            <PencilSimpleIcon />
          </Button>
        )}
      </div>

      <Gauge total={c.unitsPerPack} left={s.unitsLeft} color={levelColor} />

      <div className="flex items-end justify-between gap-3">
        <p className="text-[13px] leading-snug">
          <span className="figures text-[15px] font-medium">{plural(s.unitsLeft, c.unit)}</span>
          <span className="text-pencil"> left</span>
          <br />
          <span className={cn("text-pencil", s.level === "soon" && "text-due", s.level === "out" && "text-debit")}>
            {s.level === "out"
              ? "Ran out. Restock when you buy more."
              : s.runOut
                ? `Runs out ${formatDay(s.runOut, { day: "numeric", month: "short" })}${s.buyOn ? `, buy by ${formatDay(s.buyOn, { day: "numeric", month: "short" })}` : ""}`
                : "Not being used"}
          </span>
        </p>
        <div className="flex shrink-0 gap-1">
          {!compact && <Recount c={c} />}
          <Button size="sm" variant={s.level === "ok" ? "outline" : "due"} onClick={restock} disabled={pending}>
            <PackageIcon weight="bold" /> Bought a pack
          </Button>
        </div>
      </div>
    </div>
  )
}

/** One tick per unit in the pack (up to 40), filled for what's left. */
function Gauge({ total, left, color }: { total: number; left: number; color: string }) {
  const ticks = Math.round(total)
  if (ticks > 0 && ticks <= 40) {
    return (
      <div className="flex h-5 gap-[3px]" role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={left} aria-label="Left in pack">
        {Array.from({ length: ticks }, (_, i) => {
          const fill = Math.max(0, Math.min(1, left - i))
          return (
            <span key={i} className="relative flex-1 overflow-hidden rounded-[2px] bg-rule">
              <span className={cn("absolute inset-y-0 left-0", color)} style={{ width: `${fill * 100}%` }} />
            </span>
          )
        })}
      </div>
    )
  }
  const pct = total > 0 ? Math.min(100, (left / total) * 100) : 0
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-rule" role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={left} aria-label="Left in pack">
      <div className={cn("h-full rounded-full", color)} style={{ width: `${pct}%` }} />
    </div>
  )
}

function Recount({ c }: { c: ConsumableCardData }) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(fmtUnits(c.status.unitsLeft))
  const [pending, start] = useTransition()
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label={`Correct how many ${c.unit}s are left`}>
          <ScalesIcon />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const n = Number(value)
            if (!Number.isFinite(n) || n < 0) return void toast.error("Enter how many are left")
            start(async () => {
              const res = await recountConsumable({ id: c.id, unitsLeft: n })
              if (!res.ok) return void toast.error(res.error)
              toast.success("Count updated")
              setOpen(false)
            })
          }}
        >
          <label className="text-sm font-medium">
            How many {c.unit}s are left?
            <input
              autoFocus
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="figures mt-2 h-10 w-full border-b border-input bg-transparent text-lg outline-none focus:border-credit"
            />
          </label>
          <p className="mt-2 text-[13px] text-pencil">Use this if you skipped days or used more than usual.</p>
          <Button type="submit" size="sm" className="mt-3 w-full" disabled={pending}>
            Update count
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}
