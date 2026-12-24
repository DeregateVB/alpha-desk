import { hint } from './hints'

interface WaitingProps {
  /** How many things wait. Nothing shows for 0. */
  count: number
  /** What waits, for whoever points at the number. */
  note?: string
}

/** The small number for what needs the player. */
export function Waiting({ count, note }: WaitingProps) {
  if (count === 0) return null
  return (
    <span className="ml-1.5 rounded bg-raised px-1.5 py-0.5 text-xs text-amber tabular-nums" {...hint(note)}>
      {count}
      <span className="sr-only"> {note ?? 'waiting'}</span>
    </span>
  )
}
