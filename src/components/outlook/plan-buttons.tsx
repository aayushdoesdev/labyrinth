"use client"

import type { ReactNode } from "react"
import { PlusIcon } from "@phosphor-icons/react"
import { useQuickAdd, type EditableTxn, type QuickAddOptions } from "@/components/quick-add/context"
import { cn } from "@/lib/utils"

/** Opens the add sheet as a plan (a one-off future entry) on the given day. */
export function PlanButton({
  date,
  type = "expense",
  children,
  className,
  variant = "ghost",
}: {
  date: string
  type?: QuickAddOptions["type"]
  children: ReactNode
  className?: string
  variant?: "ghost" | "solid"
}) {
  const { open } = useQuickAdd()
  return (
    <button
      type="button"
      onClick={() => open({ status: "planned", type, date })}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        variant === "solid"
          ? "bg-credit font-semibold text-primary-foreground hover:bg-[#d6fa78]"
          : "border border-rule text-pencil hover:border-pencil hover:text-foreground",
        className
      )}
    >
      <PlusIcon weight="bold" className="size-3.5" />
      {children}
    </button>
  )
}

/** A planned entry's name that opens it for editing (move the date, change the amount, delete it). */
export function EditPlanned({ txn, children, className }: { txn: EditableTxn; children: ReactNode; className?: string }) {
  const { open } = useQuickAdd()
  return (
    <button
      type="button"
      onClick={() => open({ edit: txn })}
      className={cn("truncate text-left underline decoration-rule decoration-dotted underline-offset-4 hover:decoration-pencil", className)}
    >
      {children}
    </button>
  )
}
