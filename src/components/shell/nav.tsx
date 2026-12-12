"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BookOpenTextIcon,
  CalendarDotsIcon,
  ChartBarIcon,
  ChartLineUpIcon,
  GearSixIcon,
  HouseSimpleIcon,
  LockSimpleIcon,
  PlusIcon,
  RepeatIcon,
  WalletIcon,
  DotsThreeOutlineIcon,
} from "@phosphor-icons/react"
import { logout } from "@/actions/auth"
import { LabyrinthMark } from "@/components/logo"
import { HideAmountsButton } from "@/components/hide-amounts"
import { cn } from "@/lib/utils"
import { useQuickAdd } from "@/components/quick-add/context"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

const links = [
  { href: "/", label: "Home", icon: HouseSimpleIcon },
  { href: "/activity", label: "Passbook", icon: BookOpenTextIcon },
  { href: "/calendar", label: "Calendar", icon: CalendarDotsIcon },
  { href: "/plan", label: "Plan", icon: RepeatIcon },
  { href: "/outlook", label: "Outlook", icon: ChartLineUpIcon },
  { href: "/insights", label: "Insights", icon: ChartBarIcon },
  { href: "/accounts", label: "Accounts", icon: WalletIcon },
  { href: "/settings", label: "Settings", icon: GearSixIcon },
] as const

function useActive() {
  const pathname = usePathname()
  return (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href))
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-baseline gap-1.5 text-lg font-bold tracking-[-0.04em] [font-stretch:88%]", className)}>
      <LabyrinthMark className="size-[1em] shrink-0 translate-y-[0.12em] text-bone" />
      Labyrinth
    </span>
  )
}

/** Desktop: a quiet left rail. */
export function Rail() {
  const isActive = useActive()
  const { open } = useQuickAdd()
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-rule px-4 py-6 lg:flex">
      <div className="flex items-center justify-between pl-2">
        <Link href="/">
          <Wordmark />
        </Link>
        <HideAmountsButton className="grid size-9 place-items-center rounded-md" />
      </div>
      <button
        onClick={() => open()}
        className="mt-7 flex h-11 items-center gap-2 rounded-md bg-credit px-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-[#d6fa78] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
      >
        <PlusIcon weight="bold" className="size-4" />
        Add entry
        <kbd className="figures ml-auto rounded-sm bg-black/10 px-1.5 text-[11px]">N</kbd>
      </button>
      <nav className="mt-6 flex flex-col gap-0.5">
        {links.map(({ href, label, icon: Icon }) => {
          const active = isActive(href)
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex h-10 items-center gap-3 rounded-md px-2 text-[15px] text-pencil transition-colors hover:text-foreground",
                active && "bg-secondary text-foreground"
              )}
            >
              <Icon weight={active ? "fill" : "regular"} className={cn("size-[18px]", active && "text-credit")} />
              {label}
            </Link>
          )
        })}
      </nav>
      <form action={logout} className="mt-auto">
        <button className="flex h-10 w-full items-center gap-3 rounded-md px-2 text-[15px] text-pencil transition-colors hover:text-foreground">
          <LockSimpleIcon className="size-[18px]" />
          Lock
        </button>
      </form>
    </aside>
  )
}

/** Mobile: a slim top bar for secondary places. */
export function TopBar() {
  return (
    <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-rule/70 bg-background/85 px-4 backdrop-blur-md lg:hidden">
      <Link href="/">
        <Wordmark />
      </Link>
      <div className="flex items-center gap-1">
        <HideAmountsButton className="grid size-10 place-items-center rounded-md" />
        <Link href="/calendar" aria-label="Calendar" className="grid size-10 place-items-center rounded-md text-pencil hover:text-foreground">
          <CalendarDotsIcon className="size-5" />
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger aria-label="More" className="grid size-10 place-items-center rounded-md text-pencil outline-none hover:text-foreground">
            <DotsThreeOutlineIcon className="size-5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem asChild>
              <Link href="/insights">
                <ChartBarIcon /> Insights
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/accounts">
                <WalletIcon /> Accounts
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings">
                <GearSixIcon /> Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => logout()}>
              <LockSimpleIcon /> Lock
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

/** Mobile: thumb-reach tabs with the add button in the middle. */
export function BottomBar() {
  const isActive = useActive()
  const { open } = useQuickAdd()
  const tabs = [links[0], links[1], null, links[3], links[4]]
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-background/90 backdrop-blur-md lg:hidden">
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
        {tabs.map((tab, i) =>
          tab ? (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={isActive(tab.href) ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 py-1 text-[11px] font-medium text-pencil transition-colors",
                  isActive(tab.href) && "text-foreground"
                )}
              >
                <tab.icon weight={isActive(tab.href) ? "fill" : "regular"} className={cn("size-[22px]", isActive(tab.href) && "text-credit")} />
                {tab.label}
              </Link>
            </li>
          ) : (
            <li key={i} className="flex justify-center">
              <button
                onClick={() => open()}
                aria-label="Add entry"
                className="grid size-14 -translate-y-3 place-items-center rounded-2xl bg-credit text-primary-foreground shadow-[0_0_0_6px_var(--background)] transition-transform active:scale-95"
              >
                <PlusIcon weight="bold" className="size-6" />
              </button>
            </li>
          )
        )}
      </ul>
    </nav>
  )
}
