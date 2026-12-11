"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import { toast } from "sonner"
import { ArrowRightIcon, BackspaceIcon, CalendarBlankIcon, CheckIcon, TrashIcon } from "@phosphor-icons/react"
import { deleteTransaction, markPlannedDone, saveTransaction } from "@/actions/transactions"
import { CategoryBadge } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer"
import { Switch } from "@/components/ui/switch"
import { useMediaQuery } from "@/hooks/use-media-query"
import { addDays, formatDay, todayIST } from "@/lib/dates"
import { formatINR, toPaise } from "@/lib/money"
import { cn } from "@/lib/utils"
import { useQuickAdd, type QuickAddOptions } from "./context"

export type SheetAccount = { id: number; name: string; kind: string; color: string; archived: boolean }
export type SheetCategory = { id: number; name: string; kind: "expense" | "income"; color: string; icon: string }

type Kind = "expense" | "income" | "transfer"

const LAST_ACCOUNT_KEY = "pb:last-account"

export function QuickAddSheet({ accounts, categories }: { accounts: SheetAccount[]; categories: SheetCategory[] }) {
  const { isOpen, setOpen, options, open } = useQuickAdd()
  const isDesktop = useMediaQuery("(min-width: 768px)")
  const title = options.edit ? "Edit entry" : "Add entry"
  const description = "Record money in, money out, or a move between accounts."

  // "N" opens the sheet from anywhere (desktop habit).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey) return
      if (el.closest("input, textarea, select, [contenteditable=true]")) return
      e.preventDefault()
      open()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  const form = (
    <EntryForm
      key={JSON.stringify(options)}
      options={options}
      accounts={accounts.filter((a) => !a.archived || a.id === options.edit?.accountId)}
      categories={categories}
      keypad={!isDesktop}
      onDone={() => setOpen(false)}
    />
  )

  if (isDesktop) {
    return (
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent className="gap-0 p-0 sm:max-w-[30rem]">
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <DialogDescription className="sr-only">{description}</DialogDescription>
          {form}
        </DialogContent>
      </Dialog>
    )
  }
  return (
    <Drawer open={isOpen} onOpenChange={setOpen} repositionInputs={false}>
      <DrawerContent>
        <DrawerTitle className="sr-only">{title}</DrawerTitle>
        <DrawerDescription className="sr-only">{description}</DrawerDescription>
        {form}
      </DrawerContent>
    </Drawer>
  )
}

function EntryForm({
  options,
  accounts,
  categories,
  keypad,
  onDone,
}: {
  options: QuickAddOptions
  accounts: SheetAccount[]
  categories: SheetCategory[]
  keypad: boolean
  onDone: () => void
}) {
  const edit = options.edit
  const today = todayIST()
  const [kind, setKind] = useState<Kind>(edit?.type ?? options.type ?? "expense")
  const [amount, setAmount] = useState(edit ? String(edit.amount / 100) : "")
  const [categoryId, setCategoryId] = useState<number | null>(edit?.categoryId ?? null)
  const [accountId, setAccountId] = useState<number>(() => {
    if (edit) return edit.accountId
    if (options.accountId) return options.accountId
    const last = typeof window !== "undefined" ? Number(localStorage.getItem(LAST_ACCOUNT_KEY)) : NaN
    return accounts.find((a) => a.id === last)?.id ?? accounts[0]?.id
  })
  const [toAccountId, setToAccountId] = useState<number | null>(
    edit?.toAccountId ?? accounts.find((a) => a.kind === "cash" && a.id !== accountId)?.id ?? null
  )
  const startsPlanned = (edit?.status ?? options.status) === "planned"
  // A plan is for later: default it to tomorrow so it doesn't land as "due today" the moment it's saved.
  const [date, setDate] = useState(edit?.date ?? options.date ?? (startsPlanned ? addDays(today, 1) : today))
  const [note, setNote] = useState(edit?.note ?? "")
  const [planned, setPlannedState] = useState(startsPlanned)

  function setPlanned(on: boolean) {
    setPlannedState(on)
    if (on && date <= today) setDate(addDays(today, 1))
    if (!on && date > today) setDate(today)
  }
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [pending, startTransition] = useTransition()
  const amountRef = useRef<HTMLInputElement>(null)

  const cats = useMemo(() => categories.filter((c) => c.kind === kind), [categories, kind])
  const paise = toPaise(amount || "0")
  const valid = paise > 0 && accountId && (kind !== "transfer" || (toAccountId && toAccountId !== accountId))

  useEffect(() => {
    if (!keypad) amountRef.current?.focus()
  }, [keypad])

  function switchKind(k: Kind) {
    setKind(k)
    if (!categories.some((c) => c.id === categoryId && c.kind === k)) setCategoryId(null)
  }

  function press(key: string) {
    setAmount((cur) => {
      if (key === "back") return cur.slice(0, -1)
      if (key === ".") return cur.includes(".") ? cur : (cur || "0") + "."
      const [, dec] = cur.split(".")
      if (dec !== undefined && dec.length >= 2) return cur
      if (cur.replace(".", "").length >= 10) return cur
      if (cur === "0") return key === "00" ? cur : key
      if (!cur && key === "00") return cur
      return cur + key
    })
  }

  function submit() {
    if (!valid) {
      toast.error(paise > 0 ? "Pick two different accounts for a transfer" : "Enter an amount")
      return
    }
    startTransition(async () => {
      const res = await saveTransaction({
        id: edit?.id,
        type: kind,
        status: planned ? "planned" : "posted",
        amount: paise,
        accountId,
        toAccountId: kind === "transfer" ? toAccountId : null,
        categoryId: kind === "transfer" ? null : categoryId,
        note: note.trim() || null,
        date,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      localStorage.setItem(LAST_ACCOUNT_KEY, String(accountId))
      const what = planned ? "Planned" : kind === "income" ? "Income added" : kind === "transfer" ? "Transfer recorded" : "Expense added"
      toast.success(edit ? "Saved" : what, { description: `${formatINR(paise)}${note ? ` · ${note}` : ""}` })
      onDone()
    })
  }

  function remove() {
    if (!edit) return
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    startTransition(async () => {
      const res = await deleteTransaction(edit.id)
      if (!res.ok) return void toast.error(res.error)
      toast.success("Deleted")
      onDone()
    })
  }

  function markDone() {
    if (!edit) return
    startTransition(async () => {
      const res = await markPlannedDone({ id: edit.id, amount: paise })
      if (!res.ok) return void toast.error(res.error)
      toast.success(kind === "income" ? "Marked as received" : "Marked as paid")
      onDone()
    })
  }

  const quickDays = planned
    ? [
        { d: addDays(today, 1), label: "Tomorrow" },
        { d: addDays(today, 7), label: "In a week" },
      ]
    : [
        { d: today, label: "Today" },
        { d: addDays(today, -1), label: "Yesterday" },
      ]

  const accent = kind === "income" ? "text-credit" : kind === "transfer" ? "text-transfer" : "text-debit"
  const saveLabel = edit ? "Save changes" : planned ? "Add to plan" : kind === "income" ? "Add income" : kind === "transfer" ? "Move money" : "Add expense"

  return (
    <form
      className="flex min-h-0 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-2 sm:px-6 sm:pt-6">
        {/* Kind */}
        <div role="radiogroup" aria-label="Type" className="grid grid-cols-3 gap-1 rounded-md bg-secondary p-1">
          {(["expense", "income", "transfer"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => switchKind(k)}
              className={cn(
                "h-9 rounded-[5px] text-sm font-medium text-pencil capitalize transition-colors",
                kind === k && "bg-background text-foreground shadow-[inset_0_0_0_1px_var(--rule)]"
              )}
            >
              {k === "expense" ? "Out" : k === "income" ? "In" : "Move"}
            </button>
          ))}
        </div>

        {/* Amount */}
        <label className="mt-5 flex items-baseline justify-center gap-1">
          <span className="sr-only">Amount in rupees</span>
          <span className={cn("display-figures text-3xl opacity-60", accent)}>₹</span>
          {keypad ? (
            <output aria-live="polite" className={cn("display-figures min-w-[1ch] text-[3.25rem] leading-none font-semibold", accent, !amount && "opacity-30")}>
              {amount ? formatAmountTyping(amount) : "0"}
            </output>
          ) : (
            <input
              ref={amountRef}
              aria-label="Amount in rupees"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").replace(/(\.\d{2}).+/, "$1"))}
              // Grow with the number so the ₹ stays right beside it.
              style={{ width: `${Math.max(1, amount.length) + 0.15}ch` }}
              className={cn(
                "display-figures max-w-[11ch] bg-transparent text-left text-[3.25rem] leading-none font-semibold outline-none placeholder:opacity-30",
                accent
              )}
            />
          )}
        </label>

        {/* Category or accounts */}
        {kind !== "transfer" ? (
          <Field label="Category">
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              {cats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={categoryId === c.id}
                  onClick={() => setCategoryId(categoryId === c.id ? null : c.id)}
                  className={cn(
                    "flex h-10 shrink-0 items-center gap-2 rounded-full border border-rule py-1 pr-3.5 pl-1 text-sm transition-colors",
                    categoryId === c.id ? "border-transparent bg-foreground text-background" : "hover:border-pencil"
                  )}
                >
                  <CategoryBadge icon={c.icon} color={c.color} size="sm" className="rounded-full" />
                  {c.name}
                </button>
              ))}
            </div>
          </Field>
        ) : null}

        <Field label={kind === "transfer" ? "From" : kind === "income" ? "Into" : "Paid from"}>
          <AccountChips accounts={accounts} value={accountId} onChange={setAccountId} />
        </Field>
        {kind === "transfer" && (
          <Field label="To">
            <AccountChips accounts={accounts} value={toAccountId} onChange={setToAccountId} disabledId={accountId} />
          </Field>
        )}

        <Field label="When">
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            {quickDays.map(({ d, label }) => (
              <Chip key={label} active={date === d} onClick={() => setDate(d)}>
                {label}
              </Chip>
            ))}
            <label
              className={cn(
                "relative flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-rule px-3.5 text-sm focus-within:ring-2 focus-within:ring-ring",
                !quickDays.some((q) => q.d === date) && "border-transparent bg-foreground text-background"
              )}
            >
              <CalendarBlankIcon className="size-4" />
              {!quickDays.some((q) => q.d === date) ? formatDay(date, { day: "numeric", month: "short", year: "numeric" }) : "Pick a day"}
              <input
                type="date"
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
                className="absolute inset-0 cursor-pointer opacity-0"
                aria-label="Pick a date"
              />
            </label>
          </div>
        </Field>

        <Field label="Note">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder={planned && kind === "income" ? "e.g. Rahul paying me back" : planned ? "e.g. New phone" : kind === "income" ? "e.g. December salary" : kind === "transfer" ? "e.g. ATM withdrawal" : "e.g. Swiggy, auto to office"}
            className="h-10 w-full border-b border-input bg-transparent text-base outline-none placeholder:text-pencil/60 focus:border-credit md:text-sm"
          />
        </Field>

        <label className="mt-5 flex items-center justify-between gap-4 rounded-md border border-rule px-3 py-2.5">
          <span>
            <span className="block text-sm font-medium">Plan for later</span>
            <span className="block text-[13px] text-pencil">Counts in your forecast, not your balance, until you mark it done.</span>
          </span>
          <Switch checked={planned} onCheckedChange={setPlanned} />
        </label>

        {edit && (
          <div className="mt-4 flex gap-2">
            {edit.status === "planned" && (
              <Button type="button" variant="secondary" size="sm" onClick={markDone} disabled={pending}>
                <CheckIcon /> {kind === "income" ? "Mark received" : "Mark paid"}
              </Button>
            )}
            <Button type="button" variant="destructive" size="sm" onClick={remove} disabled={pending}>
              <TrashIcon /> {confirmDelete ? "Tap again to delete" : "Delete"}
            </Button>
          </div>
        )}
      </div>

      {keypad ? (
        <Keypad onPress={press} saveLabel={saveLabel} disabled={!valid || pending} />
      ) : (
        <div className="flex justify-end gap-2 border-t border-rule px-6 py-4">
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={!valid || pending}>
            {saveLabel}
            <ArrowRightIcon weight="bold" />
          </Button>
        </div>
      )}
    </form>
  )
}

function formatAmountTyping(s: string) {
  const [int, dec] = s.split(".")
  const grouped = new Intl.NumberFormat("en-IN").format(Number(int || "0"))
  return dec !== undefined ? `${grouped}.${dec}` : grouped
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <p className="figures mb-2 text-xs text-pencil">{label}</p>
      {children}
    </div>
  )
}

function Chip({ active, children, ...props }: React.ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "flex h-10 shrink-0 items-center gap-2 rounded-full border border-rule px-3.5 text-sm transition-colors hover:border-pencil disabled:opacity-35",
        active && "border-transparent bg-foreground text-background hover:border-transparent"
      )}
      {...props}
    >
      {children}
    </button>
  )
}

function AccountChips({
  accounts,
  value,
  onChange,
  disabledId,
}: {
  accounts: SheetAccount[]
  value: number | null
  onChange: (id: number) => void
  disabledId?: number
}) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
      {accounts.map((a) => (
        <Chip key={a.id} active={value === a.id} disabled={a.id === disabledId} onClick={() => onChange(a.id)}>
          <span className="size-2 rounded-full" style={{ background: a.color }} />
          {a.name}
        </Chip>
      ))}
    </div>
  )
}

function Keypad({ onPress, saveLabel, disabled }: { onPress: (k: string) => void; saveLabel: string; disabled: boolean }) {
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "00"]
  return (
    <div className="pb-safe grid grid-cols-[1fr_1fr_1fr_1.15fr] gap-px border-t border-rule bg-rule">
      <div className="col-span-3 grid grid-cols-3 gap-px">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onPress(k)}
            className="figures h-14 bg-popover text-xl transition-colors active:bg-secondary"
          >
            {k}
          </button>
        ))}
      </div>
      <div className="grid grid-rows-[56px_1fr] gap-px">
        <button type="button" aria-label="Delete digit" onClick={() => onPress("back")} className="grid place-items-center bg-popover active:bg-secondary">
          <BackspaceIcon className="size-6" />
        </button>
        <button
          type="submit"
          disabled={disabled}
          className="flex flex-col items-center justify-center gap-1 bg-credit px-2 text-center text-sm leading-tight font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
        >
          <CheckIcon weight="bold" className="size-6" />
          {saveLabel}
        </button>
      </div>
    </div>
  )
}
