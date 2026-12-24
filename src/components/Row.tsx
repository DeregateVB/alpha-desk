import type { ReactNode } from 'react'

interface RowProps {
  title: string
  value: ReactNode
  note: string
  end: ReactNode
}

/** One entry of a list with details: a name with the number that counts, and a quiet line below. */
export function Row({ title, value, note, end }: RowProps) {
  return (
    <span className="tabular-nums">
      <span className="flex justify-between gap-2">
        <span className="truncate font-semibold">{title}</span>
        <span className="shrink-0">{value}</span>
      </span>
      <span className="flex justify-between gap-2 text-muted">
        <span className="truncate">{note}</span>
        <span className="shrink-0">{end}</span>
      </span>
    </span>
  )
}
