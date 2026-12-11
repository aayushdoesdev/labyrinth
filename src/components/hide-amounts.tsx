"use client"

import { useSyncExternalStore } from "react"
import { EyeIcon, EyeSlashIcon } from "@phosphor-icons/react"
import { cn } from "@/lib/utils"

/**
 * "Hide amounts": masks every money figure as ₹•••• (for using the app in public).
 * The choice lives in localStorage and shows up as `data-hide-amounts` on <html>;
 * CSS in globals.css does the masking, so server-rendered figures need no client code.
 */
export const HIDE_AMOUNTS_KEY = "labyrinth:hide-amounts"
const ATTR = "data-hide-amounts"
const EVENT = "labyrinth:hide-amounts"

/** Runs before first paint (inlined in the root layout) so figures never flash on reload. */
export const hideAmountsBootScript = `try{if(localStorage.getItem(${JSON.stringify(HIDE_AMOUNTS_KEY)})==="1")document.documentElement.setAttribute(${JSON.stringify(ATTR)},"")}catch(e){}`

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

export function useHideAmounts() {
  const hidden = useSyncExternalStore(
    subscribe,
    () => document.documentElement.hasAttribute(ATTR),
    () => false
  )
  function setHidden(next: boolean) {
    document.documentElement.toggleAttribute(ATTR, next)
    try {
      if (next) localStorage.setItem(HIDE_AMOUNTS_KEY, "1")
      else localStorage.removeItem(HIDE_AMOUNTS_KEY)
    } catch {}
    window.dispatchEvent(new Event(EVENT))
  }
  return { hidden, setHidden, toggle: () => setHidden(!hidden) }
}

export function HideAmountsButton({ className, withLabel = false }: { className?: string; withLabel?: boolean }) {
  const { hidden, toggle } = useHideAmounts()
  const Icon = hidden ? EyeSlashIcon : EyeIcon
  const label = hidden ? "Show amounts" : "Hide amounts"
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={hidden}
      aria-label={withLabel ? undefined : label}
      title={label}
      className={cn("text-pencil transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", className)}
    >
      <Icon className={withLabel ? "size-[18px]" : "size-5"} />
      {withLabel && label}
    </button>
  )
}
