"use client"

import { cn } from "@/lib/utils"

export const SWATCHES = [
  "#C8F25A", "#9BD97A", "#5FD4B4", "#7CC4F0", "#8FD3F0", "#C9A2F5",
  "#F07BB8", "#F5A3C7", "#FF9F6E", "#E8735C", "#F2C14B", "#FFD166",
  "#CFCAB8", "#A39E90",
]

export function Swatches({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Colour" className="flex flex-wrap gap-2">
      {SWATCHES.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value.toLowerCase() === c.toLowerCase()}
          aria-label={c}
          onClick={() => onChange(c)}
          className={cn(
            "size-8 rounded-md transition-transform outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value.toLowerCase() === c.toLowerCase() && "scale-90 ring-2 ring-foreground ring-offset-2 ring-offset-popover"
          )}
          style={{ background: c }}
        />
      ))}
    </div>
  )
}
