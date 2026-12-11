import * as React from "react"
import { cn } from "@/lib/utils"

/** Ledger-style field: no box, just a ruled baseline that lights up on focus. */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-none border-0 border-b border-input bg-transparent px-0 py-1 text-base transition-colors outline-none placeholder:text-pencil/70 focus-visible:border-credit disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-debit md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
