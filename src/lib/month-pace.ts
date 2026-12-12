import { daysInMonth, type Day } from "./dates"

type Txn = {
  type: string
  status: string
  amount: number
  accountId: number
  toAccountId: number | null
  date: Day
  recurringRuleId: number | null
  consumableId: number | null
}

export type MonthPace = {
  /** Main balance on the 1st, before anything this month. */
  startBalance: number
  /** Expected main balance on the last day of the month. */
  projectedEnd: number
  /** projectedEnd − startBalance: what this month adds to (or takes from) your balance. */
  saving: number
  /** Day-to-day spending so far this month (no bills, no restocks), today included. */
  everydaySoFar: number
  /** What your usual daily spending adds up to by today. */
  everydayExpected: number
  /** Your usual daily spending over the whole month. */
  everydayMonth: number
  /** Days left after today. */
  daysLeft: number
  /** Per day for the rest of the month to finish on your usual total (0 if you're already past it). */
  perDayToStayUsual: number
}

/** Signed effect of a posted entry on the main balance. */
function mainEffect(t: Txn, inMain: Set<number>): number {
  if (t.type === "income") return inMain.has(t.accountId) ? t.amount : 0
  if (t.type === "expense") return inMain.has(t.accountId) ? -t.amount : 0
  const fromIn = inMain.has(t.accountId)
  const toIn = t.toAccountId != null && inMain.has(t.toAccountId)
  return fromIn === toIn ? 0 : fromIn ? -t.amount : t.amount
}

/**
 * How this month is going: what it should leave you with, and how your
 * day-to-day spending compares with your usual pace. `monthTxns` are this
 * month's posted entries; `projectedEnd` comes from the forecast.
 */
export function monthPace({
  today,
  main,
  monthTxns,
  inMain,
  usualPerDay,
  projectedEnd,
}: {
  today: Day
  main: number
  monthTxns: Txn[]
  inMain: Set<number>
  usualPerDay: number
  projectedEnd: number
}): MonthPace {
  const month = today.slice(0, 7)
  const thisMonth = monthTxns.filter((t) => t.status === "posted" && t.date.startsWith(month))
  const startBalance = main - thisMonth.reduce((s, t) => s + mainEffect(t, inMain), 0)

  const everydaySoFar = thisMonth
    .filter((t) => t.type === "expense" && t.date <= today && inMain.has(t.accountId) && t.recurringRuleId == null && t.consumableId == null)
    .reduce((s, t) => s + t.amount, 0)
  const day = Number(today.slice(8, 10))
  const total = daysInMonth(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1)
  const daysLeft = total - day
  const everydayMonth = usualPerDay * total
  const left = everydayMonth - everydaySoFar

  return {
    startBalance,
    projectedEnd,
    saving: projectedEnd - startBalance,
    everydaySoFar,
    everydayExpected: usualPerDay * day,
    everydayMonth,
    daysLeft,
    perDayToStayUsual: daysLeft > 0 && left > 0 ? Math.floor(left / daysLeft / 100) * 100 : 0,
  }
}
