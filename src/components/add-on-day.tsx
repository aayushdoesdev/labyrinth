"use client"

import { PlusIcon } from "@phosphor-icons/react"
import { useQuickAdd } from "@/components/quick-add/context"
import { Button } from "@/components/ui/button"

export function AddOnDay({ date, planned }: { date: string; planned: boolean }) {
  const { open } = useQuickAdd()
  return (
    <Button size="sm" variant="outline" onClick={() => open({ date, status: planned ? "planned" : "posted" })}>
      <PlusIcon weight="bold" /> {planned ? "Plan something" : "Add entry"}
    </Button>
  )
}
