"use client"

import { useState, useTransition } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { PlusIcon } from "@phosphor-icons/react"
import { setRuleActive } from "@/actions/plan"
import { Amount, CategoryBadge, EmptyState, Panel } from "@/components/kit"
import { ConsumableCard, type ConsumableCardData } from "@/components/plan/consumable-card"
import { ConsumableForm, type ConsumableFormValue } from "@/components/plan/consumable-form"
import { RuleForm, type RuleFormValue } from "@/components/plan/rule-form"
import { useQuickAdd } from "@/components/quick-add/context"
import { ResponsiveSheet } from "@/components/responsive-sheet"
import { PlannedList } from "@/components/plan/planned-list"
import type { ListTxn } from "@/components/txn-list"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatDay } from "@/lib/dates"
import { cn } from "@/lib/utils"

export type PlanRule = RuleFormValue & {
  active: boolean
  schedule: string
  next: string | null
  last: string | null
  paid: number
  monthly: number
}

type Cat = { id: number; name: string; kind: "expense" | "income"; color: string; icon: string }
type Acc = { id: number; name: string; color: string; archived: boolean }

export function PlanBoard({
  rules,
  planned,
  consumables,
  accounts,
  categories,
  today,
}: {
  rules: PlanRule[]
  planned: ListTxn[]
  consumables: (ConsumableCardData & { form: ConsumableFormValue })[]
  accounts: Acc[]
  categories: Cat[]
  today: string
}) {
  const router = useRouter()
  const params = useSearchParams()
  const tab = params.get("tab") ?? "recurring"
  const { open: openQuickAdd } = useQuickAdd()
  const [ruleSheet, setRuleSheet] = useState<{ open: boolean; rule?: RuleFormValue }>({ open: false })
  const [conSheet, setConSheet] = useState<{ open: boolean; value?: ConsumableFormValue }>({ open: false })
  const activeAccounts = accounts.filter((a) => !a.archived)
  const cat = new Map(categories.map((c) => [c.id, c]))

  const outRules = rules.filter((r) => r.type === "expense")
  const inRules = rules.filter((r) => r.type === "income")
  const monthlyOut = outRules.filter((r) => r.active).reduce((s, r) => s + r.monthly, 0)
  const monthlyIn = inRules.filter((r) => r.active).reduce((s, r) => s + r.monthly, 0)

  return (
    <>
      <Tabs value={tab} onValueChange={(v) => router.replace(v === "recurring" ? "/plan" : `/plan?tab=${v}`, { scroll: false })}>
        <div className="flex items-end justify-between gap-3">
          <TabsList className="flex-1">
            <TabsTrigger value="recurring">
              Recurring <Count n={rules.filter((r) => r.active).length} />
            </TabsTrigger>
            <TabsTrigger value="planned">
              One-offs <Count n={planned.length} />
            </TabsTrigger>
            <TabsTrigger value="consumables">
              Packs <Count n={consumables.filter((c) => c.active).length} />
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="recurring" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-pencil">
              Fixed costs come to <Amount value={Math.round(monthlyOut)} className="text-foreground" /> a month
              {monthlyIn > 0 && (
                <>
                  , against <Amount value={Math.round(monthlyIn)} tone="income" /> of regular income
                </>
              )}
              .
            </p>
            <Button size="sm" onClick={() => setRuleSheet({ open: true })}>
              <PlusIcon weight="bold" /> Add recurring
            </Button>
          </div>
          {rules.length === 0 ? (
            <Panel>
              <EmptyState title="Nothing recurring yet.">
                Add your salary, rent, EMIs and subscriptions like Claude Pro. They&rsquo;ll appear as due on the right day and feed your forecast.
              </EmptyState>
            </Panel>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <RuleGroup title="Going out" rules={outRules} cat={cat} today={today} onEdit={(r) => setRuleSheet({ open: true, rule: r })} />
              <RuleGroup title="Coming in" rules={inRules} cat={cat} today={today} onEdit={(r) => setRuleSheet({ open: true, rule: r })} />
            </div>
          )}
        </TabsContent>

        <TabsContent value="planned" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-pencil">One-time things you expect: a phone next month, an invoice that&rsquo;s due.</p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => openQuickAdd({ status: "planned", type: "income" })}>
                <PlusIcon weight="bold" /> Expected income
              </Button>
              <Button size="sm" onClick={() => openQuickAdd({ status: "planned", type: "expense" })}>
                <PlusIcon weight="bold" /> Planned expense
              </Button>
            </div>
          </div>
          <Panel className="overflow-hidden">
            {planned.length ? (
              <PlannedList txns={planned} categories={categories} accounts={accounts} today={today} />
            ) : (
              <EmptyState title="No one-off plans.">Planned items count toward your forecast until you mark them done.</EmptyState>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="consumables" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-xl text-sm text-pencil">
              Things you buy in packs and use daily, like protein, coffee beans or a gas cylinder. You see the cost of each use and when to buy again.
            </p>
            <Button size="sm" onClick={() => setConSheet({ open: true })}>
              <PlusIcon weight="bold" /> Track a pack
            </Button>
          </div>
          {consumables.length ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {consumables.map((c) => (
                <Panel key={c.id} className={cn("p-4 sm:p-5", !c.active && "opacity-50")}>
                  <ConsumableCard c={c} onEdit={() => setConSheet({ open: true, value: c.form })} />
                </Panel>
              ))}
            </div>
          ) : (
            <Panel>
              <EmptyState title="No packs tracked yet.">
                Example: a 1 kg tub of protein with 27 scoops for ₹2,700 works out to ₹100 a scoop and lasts 27 days at one a day.
              </EmptyState>
            </Panel>
          )}
        </TabsContent>
      </Tabs>

      <ResponsiveSheet
        open={ruleSheet.open}
        onOpenChange={(open) => setRuleSheet((s) => ({ ...s, open }))}
        title={ruleSheet.rule ? `Edit ${ruleSheet.rule.name}` : "Add a recurring item"}
        description={ruleSheet.rule ? undefined : "Bills, EMIs, subscriptions and salary. Each payment shows up as due, ready to mark as paid."}
      >
        <RuleForm
          key={ruleSheet.rule?.id ?? "new"}
          rule={ruleSheet.rule}
          accounts={activeAccounts}
          categories={categories}
          onDone={() => setRuleSheet({ open: false })}
        />
      </ResponsiveSheet>
      <ResponsiveSheet
        open={conSheet.open}
        onOpenChange={(open) => setConSheet((s) => ({ ...s, open }))}
        title={conSheet.value ? `Edit ${conSheet.value.name}` : "Track a pack"}
      >
        <ConsumableForm
          key={conSheet.value?.id ?? "new"}
          value={conSheet.value}
          accounts={activeAccounts}
          categories={categories.filter((c) => c.kind === "expense")}
          onDone={() => setConSheet({ open: false })}
        />
      </ResponsiveSheet>
    </>
  )
}

function Count({ n }: { n: number }) {
  return n ? <span className="figures text-xs text-pencil">{n}</span> : null
}

function RuleGroup({
  title,
  rules,
  cat,
  today,
  onEdit,
}: {
  title: string
  rules: PlanRule[]
  cat: Map<number, Cat>
  today: string
  onEdit: (r: PlanRule) => void
}) {
  if (!rules.length) return null
  return (
    <Panel className="self-start overflow-hidden">
      <h3 className="px-4 pt-4 pb-2 text-[15px] font-semibold sm:px-5">{title}</h3>
      <ul className="divide-y divide-rule/70">
        {rules.map((r) => (
          <RuleRow key={r.id} r={r} c={r.categoryId ? cat.get(r.categoryId) : undefined} today={today} onEdit={() => onEdit(r)} />
        ))}
      </ul>
    </Panel>
  )
}

function RuleRow({ r, c, today, onEdit }: { r: PlanRule; c?: Cat; today: string; onEdit: () => void }) {
  const [pending, start] = useTransition()
  const paidTotal = r.installmentsPaidBefore + r.paid
  const finished = r.totalInstallments != null && paidTotal >= r.totalInstallments
  return (
    <li className={cn("flex items-start gap-3 px-4 py-3.5 sm:px-5", (!r.active || pending) && "opacity-50")}>
      <button onClick={onEdit} className="flex min-w-0 flex-1 items-start gap-3 text-left outline-none focus-visible:underline">
        <CategoryBadge icon={c?.icon} color={c?.color} match={r.name} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-[15px] font-medium">{r.name}</span>
            <Amount value={r.amount} tone={r.type === "income" ? "income" : "neutral"} className="text-[15px]" />
          </span>
          <span className="mt-0.5 block text-[13px] text-pencil">
            {r.schedule}
            {r.next && r.active && !finished ? `, next on ${formatDay(r.next, { day: "numeric", month: "short", ...(r.next.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}) })}` : ""}
            {r.frequency !== "monthly" && (
              <>
                {" "}
                (<Amount value={Math.round(r.monthly)} tone="muted" /> a month)
              </>
            )}
          </span>
          {r.totalInstallments != null && (
            <span className="mt-2.5 block">
              <span className="flex h-1.5 overflow-hidden rounded-full bg-rule">
                <span className="rounded-full bg-foreground" style={{ width: `${Math.min(100, (paidTotal / r.totalInstallments) * 100)}%` }} />
              </span>
              <span className="figures mt-1.5 flex justify-between text-[12px] text-pencil">
                <span>
                  {paidTotal} of {r.totalInstallments} paid
                </span>
                {r.last && <span>{finished ? "Done" : `Ends ${formatDay(r.last, { month: "short", year: "numeric" })}`}</span>}
              </span>
            </span>
          )}
        </span>
      </button>
      <Switch
        checked={r.active}
        aria-label={r.active ? `Pause ${r.name}` : `Resume ${r.name}`}
        className="mt-1.5"
        onCheckedChange={(active) =>
          start(async () => {
            const res = await setRuleActive({ id: r.id, active })
            if (!res.ok) toast.error(res.error)
            else toast(active ? `${r.name} resumed` : `${r.name} paused. It won't show as due or count in the forecast.`)
          })
        }
      />
    </li>
  )
}
