"use client"

import { Masked } from "@/components/kit"
import { Area, AreaChart, CartesianGrid, ReferenceDot, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts"
import { ChartContainer, type ChartConfig } from "@/components/ui/chart"
import { formatDay } from "@/lib/dates"
import { formatCompactINR, formatINR } from "@/lib/money"
import { cn } from "@/lib/utils"
import { CHART } from "./palette"

export type ForecastSeriesPoint = {
  date: string
  balance: number
  events: { label: string; amount: number }[]
}

const config = { balance: { label: "Projected balance", color: CHART.ink } } satisfies ChartConfig

export function ForecastChart({
  series,
  lowest,
  monthEnd,
  compact = false,
  className,
}: {
  series: ForecastSeriesPoint[]
  lowest: { date: string; balance: number }
  monthEnd?: string
  compact?: boolean
  className?: string
}) {
  const min = Math.min(0, ...series.map((p) => p.balance))
  const max = Math.max(...series.map((p) => p.balance))
  const pad = (max - min) * 0.12 || 1
  const dipsBelowZero = lowest.balance < 0

  return (
    <ChartContainer config={config} className={cn("aspect-auto w-full", compact ? "h-24" : "h-64 sm:h-72", className)}>
      <AreaChart data={series} margin={compact ? { top: 8, right: 4, bottom: 0, left: 4 } : { top: 16, right: 12, bottom: 4, left: 4 }}>
        <defs>
          <linearGradient id="fc-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CHART.ink} stopOpacity={0.16} />
            <stop offset="100%" stopColor={CHART.ink} stopOpacity={0} />
          </linearGradient>
        </defs>
        {!compact && <CartesianGrid vertical={false} stroke="var(--rule)" strokeDasharray="0" strokeOpacity={0.6} />}
        <XAxis
          dataKey="date"
          hide={compact}
          tickLine={false}
          axisLine={false}
          minTickGap={36}
          tickMargin={8}
          tickFormatter={(d: string) => formatDay(d, { day: "numeric", month: "short" })}
          className="figures"
        />
        <YAxis
          hide={compact}
          domain={[min - (min < 0 ? pad : 0), max + pad]}
          tickLine={false}
          axisLine={false}
          width={56}
          tickFormatter={(v: number) => formatCompactINR(v)}
          className="figures money-axis"
        />
        {(dipsBelowZero || !compact) && min < 0 && <ReferenceLine y={0} stroke={CHART.out} strokeDasharray="4 4" />}
        {monthEnd && (
          <ReferenceLine
            x={monthEnd}
            stroke="var(--pencil)"
            strokeOpacity={0.5}
            strokeDasharray="2 4"
            label={compact ? undefined : { value: "Month end", position: "insideTopRight", fill: "var(--pencil)", fontSize: 11 }}
          />
        )}
        <Tooltip cursor={{ stroke: "var(--pencil)", strokeWidth: 1 }} content={<ForecastTooltip />} />
        <Area
          dataKey="balance"
          type="stepAfter"
          stroke={CHART.ink}
          strokeWidth={2}
          fill="url(#fc-fill)"
          isAnimationActive={!compact}
          activeDot={{ r: 4, fill: CHART.ink, stroke: "var(--leaf)", strokeWidth: 2 }}
        />
        <ReferenceDot
          x={lowest.date}
          y={lowest.balance}
          r={4.5}
          fill={dipsBelowZero ? CHART.out : CHART.ink}
          stroke="var(--leaf)"
          strokeWidth={2}
          ifOverflow="extendDomain"
        />
      </AreaChart>
    </ChartContainer>
  )
}

function ForecastTooltip({ active, payload }: { active?: boolean; payload?: { payload: ForecastSeriesPoint }[] }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="min-w-44 rounded-md border border-rule bg-popover px-3 py-2 text-[13px] shadow-xl shadow-black/40">
      <p className="text-pencil">{formatDay(p.date, { weekday: "short", day: "numeric", month: "short" })}</p>
      <p className="figures mt-0.5 text-base font-medium text-foreground"><Masked>{formatINR(p.balance)}</Masked></p>
      {p.events.length > 0 && (
        <ul className="mt-1.5 space-y-0.5 border-t border-rule pt-1.5">
          {p.events.slice(0, 5).map((e, i) => (
            <li key={i} className="flex justify-between gap-4">
              <span className="truncate text-pencil">{e.label}</span>
              <span className="figures text-foreground"><Masked>{formatINR(e.amount, { sign: true })}</Masked></span>
            </li>
          ))}
          {p.events.length > 5 && <li className="text-pencil">and {p.events.length - 5} more</li>}
        </ul>
      )}
    </div>
  )
}
