import type { PotentialGuess } from '../engine/potential'
import { Term } from './Term'

/** How far a person may still grow, as far as anyone can tell. */
export function Potential({ guess }: { guess: PotentialGuess | null }) {
  if (!guess) return null
  const { low, high, reached } = guess
  let value = `${low} to ${high}`
  let note = 'A guess. It gets clearer the better you know them.'
  if (reached) {
    value = 'Reached'
    note = 'The best skill will not grow any more.'
  } else if (low === high) {
    value = `${low}`
    note = 'No skill can grow past this.'
  }
  return (
    <p className="mt-2 flex flex-wrap gap-x-3 text-xs">
      <span className="w-28 shrink-0 text-muted"><Term id="potential">Potential</Term></span>
      <span className="font-semibold tabular-nums">{value}</span>
      <span className="text-muted">{note}</span>
    </p>
  )
}
