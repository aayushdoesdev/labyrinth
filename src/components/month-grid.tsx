import Link from "next/link"
import { daysInMonth, weekdayMon0 } from "@/lib/dates"
import { formatCompactINR } from "@/lib/money"
import { cn } from "@/lib/utils"
import { Masked } from "@/components/kit"

export type DayFlow = { income: number; expense: number }
export type DayPlan = { income: number; expense: number; count: number }

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"]
const WEEKDAYS_LONG = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

/**
 * A month as a grid. Spending tints each day (one hue, more = stronger);
 * solid dots mean something happened, hollow rings mean something is coming.
 */
export function MonthGrid({
  month,
  today,
  posted,
  upcoming,
  selected,
  size = "compact",
}: {
  month: string
  today: string
  posted: Map<string, DayFlow>
  upcoming: Map<string, DayPlan>
  selected?: string
  size?: "compact" | "full"
}) {
  const [y, m] = month.split("-").map(Number)
  const count = daysInMonth(y, m - 1)
  const lead = weekdayMon0(`${month}-01`)
  const maxSpend = Math.max(1, ...[...posted.values()].map((d) => d.expense))
  const full = size === "full"

  return (
    <div>
      <div className="figures mb-1 grid grid-cols-7 text-center text-[11px] text-pencil">
        {(full ? WEEKDAYS_LONG : WEEKDAYS).map((d, i) => (
          <span key={i} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <ol className={cn("grid grid-cols-7", full ? "gap-1 sm:gap-1.5" : "gap-1")}>
        {Array.from({ length: lead }, (_, i) => (
          <li key={`b${i}`} aria-hidden />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const day = `${month}-${String(i + 1).padStart(2, "0")}`
          const p = posted.get(day)
          const u = upcoming.get(day)
          const heat = p?.expense ? 0.08 + 0.4 * Math.sqrt(p.expense / maxSpend) : 0
          const isToday = day === today
          const future = day > today
          return (
            <li key={day}>
              <Link
                href={`/calendar?month=${month}&day=${day}`}
                scroll={false}
                aria-label={`${day}${p ? `, spent ${formatCompactINR(p.expense)}` : ""}${u ? `, ${u.count} coming up` : ""}`}
                aria-current={isToday ? "date" : undefined}
                className={cn(
                  "relative flex flex-col rounded-md transition-[box-shadow] outline-none hover:shadow-[inset_0_0_0_1px_var(--pencil)] focus-visible:shadow-[inset_0_0_0_2px_var(--credit)]",
                  full ? "min-h-14 p-1.5 sm:min-h-24 sm:p-2" : "aspect-square items-center justify-center",
                  isToday && "shadow-[inset_0_0_0_1.5px_var(--credit)]",
                  selected === day && "shadow-[inset_0_0_0_2px_var(--foreground)]"
                )}
                style={heat ? { background: `color-mix(in oklab, var(--debit) ${Math.round(heat * 100)}%, transparent)` } : undefined}
              >
                <span className={cn("figures text-[13px] leading-none", future && !u && "text-pencil/60", isToday && "font-semibold text-credit")}>
                  {i + 1}
                </span>
                {full ? (
                  <span className="mt-auto hidden flex-col items-end gap-0.5 text-right sm:flex">
                    {p?.income ? <span className="figures text-[11px] text-credit">+<Masked mask="••">{formatCompactINR(p.income).slice(1)}</Masked></span> : null}
                    {p?.expense ? <span className="figures text-[11px] text-foreground"><Masked mask="••">{formatCompactINR(p.expense).slice(1)}</Masked></span> : null}
                    {u ? (
                      <span className="figures rounded-sm border border-dashed border-pencil/60 px-1 text-[11px] text-pencil">
                        {u.income > u.expense ? "+" : ""}
                        <Masked mask="••">{formatCompactINR(u.income > u.expense ? u.income : u.expense).slice(1)}</Masked>
                      </span>
                    ) : null}
                  </span>
                ) : null}
                <span className={cn("flex gap-[3px]", full ? "mt-1 sm:hidden" : "absolute bottom-[14%]")}>
                  {p?.income ? <span className="size-[5px] rounded-full bg-credit" /> : null}
                  {u ? <span className="size-[5px] rounded-full border border-due" /> : null}
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
