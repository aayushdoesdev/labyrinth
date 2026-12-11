"use client"

import { useTransition } from "react"
import { toast } from "sonner"
import { CheckIcon, DotsThreeVerticalIcon, PackageIcon, CalendarPlusIcon } from "@phosphor-icons/react"
import { confirmOccurrence, markPlannedDone, skipOccurrence } from "@/actions/transactions"
import { restockConsumable } from "@/actions/plan"
import { Amount, CategoryBadge } from "@/components/kit"
import { brandFor } from "@/components/brands"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { daysBetween, formatDay, relativeDay } from "@/lib/dates"
import { formatINR } from "@/lib/money"
import { cn } from "@/lib/utils"

export type DueItem = {
  key: string
  source: "recurring" | "planned" | "restock"
  date: string
  overdue: boolean
  name: string
  type: "expense" | "income" | "transfer"
  amount: number
  categoryId: number | null
  refId: number
  installment?: { n: number; total: number }
}

export function DueList({
  items,
  categories,
  today,
  dense = false,
}: {
  items: DueItem[]
  categories: { id: number; color: string; icon: string; name: string }[]
  today: string
  dense?: boolean
}) {
  const cat = new Map(categories.map((c) => [c.id, c]))
  return (
    <ul className="divide-y divide-rule/70">
      {items.map((item) => (
        <DueRow key={item.key} item={item} category={item.categoryId ? cat.get(item.categoryId) : undefined} today={today} dense={dense} />
      ))}
    </ul>
  )
}

function DueRow({
  item,
  category,
  today,
  dense,
}: {
  item: DueItem
  category?: { color: string; icon: string; name: string }
  today: string
  dense: boolean
}) {
  const [pending, start] = useTransition()
  const days = daysBetween(today, item.date)
  const isDue = item.overdue || days <= 0
  const verb = item.source === "restock" ? "Bought" : item.type === "income" ? "Received" : item.source === "planned" ? "Done" : "Paid"

  function act() {
    start(async () => {
      const res =
        item.source === "recurring"
          ? await confirmOccurrence({ ruleId: item.refId, occurrenceDate: item.date })
          : item.source === "planned"
            ? await markPlannedDone({ id: item.refId })
            : await restockConsumable({ id: item.refId })
      if (!res.ok) return void toast.error(res.error)
      toast.success(`${item.name}: ${verb.toLowerCase()}`, { description: formatINR(item.amount) })
    })
  }

  function skip() {
    start(async () => {
      const res = await skipOccurrence({ ruleId: item.refId, occurrenceDate: item.date })
      if (!res.ok) return void toast.error(res.error)
      toast(`Skipped ${item.name} for ${formatDay(item.date, { day: "numeric", month: "short" })}`)
    })
  }

  const meta =
    item.source === "recurring"
      ? item.installment
        ? `Installment ${item.installment.n} of ${item.installment.total}`
        : (category?.name ?? "Recurring")
      : item.source === "planned"
        ? "Planned"
        : "Runs out soon"

  return (
    <li className={cn("flex items-center gap-3 px-4 sm:px-5", dense ? "py-2.5" : "py-3", pending && "opacity-50")}>
      <div className="figures w-9 shrink-0 text-center leading-none sm:w-11">
        <span className={cn("block text-lg font-medium", isDue && "text-due")}>{formatDay(item.date, { day: "numeric" })}</span>
        <span className="mt-1 block text-[11px] text-pencil">{formatDay(item.date, { month: "short" })}</span>
      </div>
      {item.source === "restock" ? (
        <span className="hidden size-9 shrink-0 place-items-center rounded-md bg-secondary text-pencil sm:grid">
          <PackageIcon weight="duotone" className="size-[18px]" />
        </span>
      ) : item.source === "planned" && !category && !brandFor(item.name) ? (
        <span className="hidden size-9 shrink-0 place-items-center rounded-md bg-secondary text-pencil sm:grid">
          <CalendarPlusIcon weight="duotone" className="size-[18px]" />
        </span>
      ) : (
        <CategoryBadge icon={category?.icon} color={category?.color} match={item.name} className="max-sm:hidden" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{item.name}</p>
        <p className="truncate text-[13px] text-pencil">
          {item.overdue ? <span className="text-due">Overdue {relativeDay(item.date, today).replace(" ago", "")}</span> : relativeDay(item.date, today)}
          {", "}
          {meta}
        </p>
      </div>
      <Amount value={item.amount} tone={item.type === "income" ? "income" : "neutral"} sign="auto" className="text-[15px]" />
      <div className="flex shrink-0 items-center">
        <Button
          size="sm"
          variant={isDue ? "due" : "outline"}
          onClick={act}
          disabled={pending}
          aria-label={`${verb}: ${item.name}`}
          className="ml-1"
        >
          <CheckIcon weight="bold" />
          <span className="hidden sm:inline">{verb}</span>
        </Button>
        {item.source === "recurring" && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label={`More for ${item.name}`} disabled={pending}>
                <DotsThreeVerticalIcon weight="bold" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={skip}>Skip this one</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </li>
  )
}
