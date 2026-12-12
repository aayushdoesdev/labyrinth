"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { Masked } from "@/components/kit"
import { Switch } from "@/components/ui/switch"
import { formatINR } from "@/lib/money"
import { USUAL_COOKIE } from "@/lib/usual"
import { cn } from "@/lib/utils"

/**
 * Switch usual day-to-day spending in or out of every forecast. Saved in a cookie
 * so Home, Plan and Outlook agree. `onChange` lets a page update instantly.
 */
export function UsualToggle({
  perDay,
  include,
  onChange,
  className,
}: {
  perDay: number
  include: boolean
  onChange?: (include: boolean) => void
  className?: string
}) {
  const router = useRouter()
  const [on, setOn] = useState(include)
  const [, start] = useTransition()
  if (perDay <= 0) return null

  function toggle(next: boolean) {
    setOn(next)
    onChange?.(next)
    document.cookie = `${USUAL_COOKIE}=${next ? "1" : "0"}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
    start(() => router.refresh())
  }

  return (
    <label className={cn("flex cursor-pointer items-center gap-2.5 text-[13px] text-pencil", className)}>
      <Switch checked={on} onCheckedChange={toggle} aria-label="Include usual spending" />
      <span>
        Usual spending <span className="figures text-foreground"><Masked>{formatINR(perDay)}</Masked></span>/day
      </span>
    </label>
  )
}
