import * as React from "react"
import { cn } from "@/lib/utils"

/** Native select (OS picker on phones), styled as a ledger field. */
function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select
        className={cn(
          "h-11 w-full appearance-none rounded-none border-0 border-b border-input bg-transparent pr-7 text-base outline-none focus-visible:border-credit md:text-sm [&>option]:bg-popover",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute top-1/2 right-1 size-3.5 -translate-y-1/2 fill-pencil">
        <path d="M3.5 6 8 10.5 12.5 6z" />
      </svg>
    </span>
  )
}

export { NativeSelect }
