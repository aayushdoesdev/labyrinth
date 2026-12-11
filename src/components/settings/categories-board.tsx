"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { PlusIcon } from "@phosphor-icons/react"
import { deleteCategory, saveCategory } from "@/actions/settings"
import { Amount, CATEGORY_ICONS, CategoryBadge, Panel, PanelHeader } from "@/components/kit"
import { FormRow, ResponsiveSheet } from "@/components/responsive-sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toPaise } from "@/lib/money"
import { cn } from "@/lib/utils"
import { SWATCHES, Swatches } from "./swatches"

type Category = { id: number; name: string; kind: "expense" | "income"; color: string; icon: string; monthlyBudget: number | null; spent: number }

export function CategoriesBoard({ categories }: { categories: Category[] }) {
  const [sheet, setSheet] = useState<{ open: boolean; category?: Category; kind?: "expense" | "income" }>({ open: false })
  return (
    <>
      <div className="grid gap-5 lg:grid-cols-2">
        {(["expense", "income"] as const).map((kind) => (
          <Panel key={kind} className="self-start overflow-hidden">
            <PanelHeader
              title={kind === "expense" ? "Spending categories" : "Income categories"}
              hint={kind === "expense" ? "Add a monthly budget to any of them." : undefined}
              action={
                <Button size="sm" variant="outline" onClick={() => setSheet({ open: true, kind })}>
                  <PlusIcon weight="bold" /> Add
                </Button>
              }
            />
            <ul className="divide-y divide-rule/70">
              {categories
                .filter((c) => c.kind === kind)
                .map((c) => (
                  <li key={c.id}>
                    <button
                      onClick={() => setSheet({ open: true, category: c, kind })}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/60 sm:px-5"
                    >
                      <CategoryBadge icon={c.icon} color={c.color} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium">{c.name}</span>
                        {c.monthlyBudget != null && (
                          <span className="mt-1.5 flex items-center gap-2">
                            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-rule">
                              <span
                                className={cn("block h-full rounded-full", c.spent > c.monthlyBudget ? "bg-debit" : "bg-foreground")}
                                style={{ width: `${Math.min(100, (c.spent / c.monthlyBudget) * 100)}%` }}
                              />
                            </span>
                          </span>
                        )}
                      </span>
                      {c.monthlyBudget != null ? (
                        <span className="text-right text-[13px] text-pencil">
                          <Amount value={c.spent} className={cn(c.spent > c.monthlyBudget ? "text-debit" : "text-foreground")} /> of{" "}
                          <Amount value={c.monthlyBudget} tone="muted" />
                        </span>
                      ) : kind === "expense" ? (
                        <span className="text-[13px] text-pencil">No budget</span>
                      ) : null}
                    </button>
                  </li>
                ))}
            </ul>
          </Panel>
        ))}
      </div>
      <ResponsiveSheet
        open={sheet.open}
        onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))}
        title={sheet.category ? `Edit ${sheet.category.name}` : sheet.kind === "income" ? "Add an income category" : "Add a spending category"}
      >
        <CategoryForm key={sheet.category?.id ?? `new-${sheet.kind}`} category={sheet.category} kind={sheet.kind ?? "expense"} onDone={() => setSheet({ open: false })} />
      </ResponsiveSheet>
    </>
  )
}

function CategoryForm({ category, kind, onDone }: { category?: Category; kind: "expense" | "income"; onDone: () => void }) {
  const [name, setName] = useState(category?.name ?? "")
  const [color, setColor] = useState(category?.color ?? SWATCHES[8])
  const [icon, setIcon] = useState(category?.icon ?? "tag")
  const [budget, setBudget] = useState(category?.monthlyBudget ? String(category.monthlyBudget / 100) : "")
  const [pending, start] = useTransition()
  const [confirmDelete, setConfirmDelete] = useState(false)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    start(async () => {
      const res = await saveCategory({
        id: category?.id,
        name,
        kind,
        color,
        icon,
        monthlyBudget: kind === "expense" && budget.trim() ? toPaise(budget) : null,
      })
      if (!res.ok) return void toast.error(res.error)
      toast.success(category ? "Saved" : `${name} added`)
      onDone()
    })
  }

  function remove() {
    if (!category) return
    if (!confirmDelete) return setConfirmDelete(true)
    start(async () => {
      const res = await deleteCategory(category.id)
      if (!res.ok) return void toast.error(res.error)
      toast.success(`Deleted ${category.name}. Its entries are now uncategorised.`)
      onDone()
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 pb-4">
      <div className="flex items-end gap-3">
        <CategoryBadge icon={icon} color={color} className="size-11" />
        <FormRow label="Name" className="flex-1">
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Coffee" />
        </FormRow>
      </div>
      {kind === "expense" && (
        <FormRow label="Monthly budget (₹)" hint="Leave empty for no budget.">
          <Input inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="5000" className="figures" />
        </FormRow>
      )}
      <div>
        <span className="figures mb-2 block text-xs text-pencil">Colour</span>
        <Swatches value={color} onChange={setColor} />
      </div>
      <div>
        <span className="figures mb-2 block text-xs text-pencil">Icon</span>
        <div role="radiogroup" aria-label="Icon" className="grid grid-cols-8 gap-1.5 sm:grid-cols-10">
          {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={icon === key}
              aria-label={key}
              onClick={() => setIcon(key)}
              className={cn("grid aspect-square place-items-center rounded-md text-pencil hover:bg-secondary hover:text-foreground", icon === key && "bg-foreground text-background hover:bg-foreground hover:text-background")}
            >
              <Icon weight="duotone" className="size-5" />
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 pt-2">
        {category ? (
          <Button type="button" variant="destructive" size="sm" onClick={remove} disabled={pending}>
            {confirmDelete ? "Tap again to delete" : "Delete"}
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={pending}>
          {category ? "Save changes" : "Add category"}
        </Button>
      </div>
    </form>
  )
}
