import type { ComponentProps, ReactNode } from "react"
import {
  AirplaneIcon,
  ArrowUUpLeftIcon,
  BabyIcon,
  BagIcon,
  BankIcon,
  BarbellIcon,
  BasketIcon,
  BriefcaseIcon,
  BusIcon,
  CarIcon,
  CoffeeIcon,
  CoinsIcon,
  ConfettiIcon,
  DeviceMobileIcon,
  DotsThreeIcon,
  FilmSlateIcon,
  ForkKnifeIcon,
  GasPumpIcon,
  GiftIcon,
  GraduationCapIcon,
  HeartbeatIcon,
  HouseIcon,
  LaptopIcon,
  LightningIcon,
  PawPrintIcon,
  PillIcon,
  RepeatIcon,
  TagIcon,
  TShirtIcon,
  WifiHighIcon,
} from "@phosphor-icons/react/ssr"
import type { Icon } from "@phosphor-icons/react"
import { cn } from "@/lib/utils"
import { splitINR } from "@/lib/money"
import { brandFor } from "@/components/brands"

/* ───────────── money ───────────── */

type Tone = "income" | "expense" | "transfer" | "neutral" | "muted"

const toneClass: Record<Tone, string> = {
  income: "text-credit",
  expense: "text-debit",
  transfer: "text-transfer",
  neutral: "text-foreground",
  muted: "text-pencil",
}

/**
 * An amount set in tabular figures. The ₹ sign and paise are quieter than the rupees,
 * the way a passbook prints them.
 */
export function Amount({
  value,
  tone = "neutral",
  sign,
  showPaise = false,
  className,
  display = false,
}: {
  value: number
  tone?: Tone
  /** "auto" prefixes + / − from the tone (income +, expense −). */
  sign?: "auto" | "always" | "never"
  showPaise?: boolean
  className?: string
  /** Large display style (hero numbers) instead of mono figures. */
  display?: boolean
}) {
  const { rupees, fraction } = splitINR(value)
  let prefix = value < 0 ? "−" : ""
  if (sign === "auto") prefix = tone === "income" ? "+" : tone === "expense" ? "−" : prefix
  if (sign === "always") prefix = value < 0 ? "−" : "+"
  if (sign === "never") prefix = ""
  const showFraction = showPaise || fraction !== "00"
  const rupee = <span className={cn("mr-[0.08em] opacity-55", display && "text-[0.55em] align-[0.6em] font-medium")}>₹</span>
  return (
    <span className={cn(display ? "display-figures" : "figures", "whitespace-nowrap", toneClass[tone], className)}>
      <span className="money-real">
        {prefix}
        {rupee}
        {rupees}
        {showFraction && <span className="text-[0.7em] opacity-60">.{fraction}</span>}
      </span>
      <MaskedFigure>
        {rupee}
        <span className={display ? "inline-block -translate-y-[0.32em] text-[0.6em] tracking-[0.1em]" : undefined}>••••</span>
      </MaskedFigure>
    </span>
  )
}

/** The stand-in shown while amounts are hidden (see the eye button). */
function MaskedFigure({ children }: { children: ReactNode }) {
  return (
    <span className="money-mask">
      <span className="sr-only">Amount hidden</span>
      <span aria-hidden>{children}</span>
    </span>
  )
}

/** Wraps an already-formatted amount (e.g. from formatINR) so the eye button can hide it. */
export function Masked({ children, mask = "₹••••", className }: { children: ReactNode; mask?: string; className?: string }) {
  return (
    <span className={className}>
      <span className="money-real">{children}</span>
      <MaskedFigure>{mask}</MaskedFigure>
    </span>
  )
}

export function toneFor(type: "income" | "expense" | "transfer"): Tone {
  return type
}

/* ───────────── layout ───────────── */

/** A leaf of the passbook: the one surface style used for grouped content. */
export function Panel({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("rounded-lg border border-rule bg-leaf", className)} {...props} />
}

export function PanelHeader({
  title,
  hint,
  action,
  className,
}: {
  title: ReactNode
  hint?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <header className={cn("flex items-start justify-between gap-3 px-4 pt-4 pb-3 sm:px-5", className)}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {hint && <p className="mt-0.5 text-[13px] text-pencil">{hint}</p>}
      </div>
      {action}
    </header>
  )
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 pt-6 pb-5 lg:pt-10">
      <h1 className="text-[2rem] leading-none font-bold tracking-[-0.035em] [font-stretch:92%] sm:text-[2.5rem]">{title}</h1>
      {children}
    </div>
  )
}

export function EmptyState({ title, children, className }: { title: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("ruled flex flex-col items-start gap-2 rounded-md px-4 py-6 sm:px-5", className)}>
      <p className="font-medium">{title}</p>
      {children && <div className="text-[13px] text-pencil">{children}</div>}
    </div>
  )
}

/* ───────────── categories ───────────── */

export const CATEGORY_ICONS: Record<string, Icon> = {
  "fork-knife": ForkKnifeIcon,
  basket: BasketIcon,
  bus: BusIcon,
  car: CarIcon,
  "gas-pump": GasPumpIcon,
  airplane: AirplaneIcon,
  house: HouseIcon,
  lightning: LightningIcon,
  wifi: WifiHighIcon,
  phone: DeviceMobileIcon,
  repeat: RepeatIcon,
  bank: BankIcon,
  heartbeat: HeartbeatIcon,
  barbell: BarbellIcon,
  pill: PillIcon,
  bag: BagIcon,
  shirt: TShirtIcon,
  gift: GiftIcon,
  confetti: ConfettiIcon,
  film: FilmSlateIcon,
  coffee: CoffeeIcon,
  education: GraduationCapIcon,
  paw: PawPrintIcon,
  baby: BabyIcon,
  briefcase: BriefcaseIcon,
  laptop: LaptopIcon,
  "arrow-u-up-left": ArrowUUpLeftIcon,
  coins: CoinsIcon,
  tag: TagIcon,
  dots: DotsThreeIcon,
}

/** A category's mark: its icon on a soft wash of its colour. */
export function CategoryBadge({
  icon,
  color,
  match,
  className,
  size = "md",
}: {
  icon: string | null | undefined
  color: string | null | undefined
  /** An entry's name: if it names a known service (Claude), show that logo instead. */
  match?: string | null
  className?: string
  size?: "sm" | "md"
}) {
  const brand = brandFor(match)
  if (brand) {
    return (
      <span
        role="img"
        aria-label={brand.name}
        className={cn("inline-grid shrink-0 place-items-center rounded-md", size === "md" ? "size-9" : "size-7", className)}
        style={{ background: `${brand.color}24`, color: brand.color }}
      >
        <brand.Mark className={size === "md" ? "size-[18px]" : "size-4"} />
      </span>
    )
  }
  const IconCmp = CATEGORY_ICONS[icon ?? "tag"] ?? TagIcon
  const c = color ?? "#8C8574"
  return (
    <span
      aria-hidden
      className={cn("inline-grid shrink-0 place-items-center rounded-md", size === "md" ? "size-9" : "size-7", className)}
      style={{ background: `${c}1f`, color: c }}
    >
      <IconCmp weight="duotone" className={size === "md" ? "size-[18px]" : "size-4"} />
    </span>
  )
}
