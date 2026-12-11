"use client"

import { Masked } from "@/components/kit"
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts"
import { ChartContainer, type ChartConfig } from "@/components/ui/chart"
import { formatMonth } from "@/lib/dates"
import { formatCompactINR, formatINR } from "@/lib/money"
import { CHART } from "./palette"

const axis = { tickLine: false, axisLine: false, className: "figures" } as const

function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-pencil">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2">
          {i.dashed ? (
            <span className="h-0 w-4 border-t-2 border-dashed" style={{ borderColor: i.color }} />
          ) : (
            <span className="size-2.5 rounded-[3px]" style={{ background: i.color }} />
          )}
          {i.label}
        </li>
      ))}
    </ul>
  )
}

function TipShell({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="min-w-40 rounded-md border border-rule bg-popover px-3 py-2 text-[13px] shadow-xl shadow-black/40">
      <p className="mb-1 text-pencil">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-pencil">
            {r.color && <span className="size-2 rounded-[2px]" style={{ background: r.color }} />}
            {r.label}
          </span>
          <span className="figures text-foreground">{r.value.includes("₹") ? <Masked>{r.value}</Masked> : r.value}</span>
        </p>
      ))}
    </div>
  )
}

/* ───────── 12 months: money in vs money out ───────── */

const inOutConfig = { income: { label: "In", color: CHART.in }, expense: { label: "Out", color: CHART.out } } satisfies ChartConfig

export function InOutChart({ data }: { data: { month: string; income: number; expense: number }[] }) {
  return (
    <div className="flex flex-col gap-3">
      <Legend items={[{ label: "Money in", color: CHART.in }, { label: "Money out", color: CHART.out }]} />
      <ChartContainer config={inOutConfig} className="aspect-auto h-64 w-full">
        <BarChart data={data} barGap={2} barCategoryGap="22%" margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--rule)" strokeOpacity={0.6} />
          <XAxis dataKey="month" {...axis} tickMargin={8} tickFormatter={(m: string) => formatMonth(m, false).split(" ")[0]} />
          <YAxis {...axis} className="figures money-axis" width={52} tickFormatter={(v: number) => formatCompactINR(v)} />
          <Tooltip
            cursor={{ fill: "var(--secondary)", opacity: 0.6 }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TipShell
                  title={formatMonth(String(payload[0].payload.month))}
                  rows={[
                    { label: "In", value: formatINR(Number(payload[0].payload.income)), color: CHART.in },
                    { label: "Out", value: formatINR(Number(payload[0].payload.expense)), color: CHART.out },
                    { label: "Kept", value: formatINR(Number(payload[0].payload.income) - Number(payload[0].payload.expense), { sign: true }) },
                  ]}
                />
              ) : null
            }
          />
          <Bar dataKey="income" fill={CHART.in} radius={[4, 4, 0, 0]} maxBarSize={22} />
          <Bar dataKey="expense" fill={CHART.out} radius={[4, 4, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ChartContainer>
    </div>
  )
}

/* ───────── cumulative spending: this month vs last ───────── */

const paceConfig = { current: { label: "This month", color: CHART.out }, previous: { label: "Last month", color: CHART.baseline } } satisfies ChartConfig

export function PaceChart({
  data,
  currentLabel,
  previousLabel,
}: {
  data: { day: number; current: number | null; previous: number | null }[]
  currentLabel: string
  previousLabel: string
}) {
  return (
    <div className="flex flex-col gap-3">
      <Legend items={[{ label: currentLabel, color: CHART.out }, { label: previousLabel, color: CHART.baseline, dashed: true }]} />
      <ChartContainer config={paceConfig} className="aspect-auto h-64 w-full">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--rule)" strokeOpacity={0.6} />
          <XAxis dataKey="day" {...axis} tickMargin={8} interval="preserveStartEnd" minTickGap={24} />
          <YAxis {...axis} className="figures money-axis" width={52} tickFormatter={(v: number) => formatCompactINR(v)} />
          <Tooltip
            cursor={{ stroke: "var(--pencil)", strokeWidth: 1 }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TipShell
                  title={`Day ${payload[0].payload.day}`}
                  rows={[
                    ...(payload[0].payload.current != null ? [{ label: currentLabel, value: formatINR(Number(payload[0].payload.current)), color: CHART.out }] : []),
                    ...(payload[0].payload.previous != null ? [{ label: previousLabel, value: formatINR(Number(payload[0].payload.previous)), color: CHART.baseline }] : []),
                  ]}
                />
              ) : null
            }
          />
          <Line dataKey="previous" stroke={CHART.baseline} strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls />
          <Line dataKey="current" stroke={CHART.out} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: "var(--leaf)", strokeWidth: 2 }} />
        </LineChart>
      </ChartContainer>
    </div>
  )
}

/* ───────── savings rate per month (polarity) ───────── */

export function SavingsChart({ data }: { data: { month: string; savingsRate: number | null; net: number }[] }) {
  const rows = data.map((d) => ({ ...d, pct: d.savingsRate == null ? 0 : Math.round(d.savingsRate * 100) }))
  return (
    <ChartContainer config={{ pct: { label: "Saved", color: CHART.in } }} className="aspect-auto h-52 w-full">
      <BarChart data={rows} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke="var(--rule)" strokeOpacity={0.6} />
        <XAxis dataKey="month" {...axis} tickMargin={8} tickFormatter={(m: string) => formatMonth(m, false).split(" ")[0]} />
        <YAxis {...axis} width={40} tickFormatter={(v: number) => `${v}%`} />
        <ReferenceLine y={0} stroke="var(--pencil)" strokeOpacity={0.6} />
        <Tooltip
          cursor={{ fill: "var(--secondary)", opacity: 0.6 }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TipShell
                title={formatMonth(String(payload[0].payload.month))}
                rows={[
                  { label: "Saved", value: payload[0].payload.savingsRate == null ? "No income" : `${payload[0].payload.pct}%` },
                  { label: "Kept", value: formatINR(Number(payload[0].payload.net), { sign: true }) },
                ]}
              />
            ) : null
          }
        />
        <Bar dataKey="pct" radius={4} maxBarSize={28}>
          {rows.map((r) => (
            <Cell key={r.month} fill={r.pct >= 0 ? CHART.in : CHART.out} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
