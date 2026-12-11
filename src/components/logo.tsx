import type { SVGProps } from "react"

/**
 * The Labyrinth mark: a two-ring square maze. You enter at the top-left;
 * the lime block in the middle is where the money is.
 * Drawn on a 24-unit grid with 2-unit walls so it holds up at favicon size.
 * Keep in sync with public/icon.svg, public/icon-maskable.svg and src/app/icon.svg.
 */
export const LABYRINTH_WALLS = "M7 2H22V22H2V2 M18 13V18H6V6H18V9 M12 18V22"

export function LabyrinthMark({ title, ...props }: SVGProps<SVGSVGElement> & { title?: string }) {
  return (
    <svg viewBox="0 0 24 24" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} {...props}>
      {title && <title>{title}</title>}
      <path d={LABYRINTH_WALLS} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="square" />
      <rect x={10} y={10} width={4} height={4} fill="var(--color-credit, #c8f25a)" />
    </svg>
  )
}
