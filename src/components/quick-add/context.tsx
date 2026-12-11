"use client"

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react"

export type EditableTxn = {
  id: number
  type: "expense" | "income" | "transfer"
  status: "posted" | "planned"
  amount: number
  accountId: number
  toAccountId: number | null
  categoryId: number | null
  note: string | null
  date: string
}

export type QuickAddOptions = {
  type?: "expense" | "income" | "transfer"
  status?: "posted" | "planned"
  date?: string
  accountId?: number
  edit?: EditableTxn
}

type Ctx = {
  isOpen: boolean
  options: QuickAddOptions
  open: (options?: QuickAddOptions) => void
  setOpen: (open: boolean) => void
}

const QuickAddContext = createContext<Ctx | null>(null)

export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [options, setOptions] = useState<QuickAddOptions>({})
  const open = useCallback((opts: QuickAddOptions = {}) => {
    setOptions(opts)
    setIsOpen(true)
  }, [])
  const value = useMemo(() => ({ isOpen, options, open, setOpen: setIsOpen }), [isOpen, options, open])
  return <QuickAddContext value={value}>{children}</QuickAddContext>
}

export function useQuickAdd() {
  const ctx = useContext(QuickAddContext)
  if (!ctx) throw new Error("useQuickAdd must be used inside QuickAddProvider")
  return ctx
}
