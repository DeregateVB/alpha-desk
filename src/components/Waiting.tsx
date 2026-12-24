import { hint } from './hints'

interface WaitingProps {
  /** How many things wait. Nothing shows for 0. */
  count: number
  /** What waits, for whoever points at the number. */
  note?: string
  /** Only the number on a phone, where there is no room for more. */
  isTight?: boolean
}

/** The small number for what needs the player. */
export function Waiting({ count, note, isTight = false }: WaitingProps) {
  if (count === 0) return null
  return (
    <span
      className={`relative rounded text-xs text-amber tabular-nums ${isTight ? 'ml-1 sm:ml-1.5 sm:bg-raised sm:px-1.5 sm:py-0.5' : 'ml-1.5 bg-raised px-1.5 py-0.5'}`}
      {...hint(note)}
    >
      {count}
      <span className="sr-only"> {note ?? 'waiting'}</span>
    </span>
  )
}
