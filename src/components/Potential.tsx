import { POTENTIAL_RANKS } from '../data/potentialRanks'
import type { PotentialView } from '../engine/selectors'
import { Term } from './Term'

/** How far a person may still grow, as far as anyone can tell. The ranks that are still possible stand out. */
export function Potential({ guess }: { guess: PotentialView | null }) {
  if (!guess) return null
  const { low, high, reached, ranks, opinion } = guess
  const [first] = ranks
  const last = ranks.at(-1)
  let note = `Skill ${low} to ${high}. It gets clearer the longer you work together.`
  if (reached) note = 'Reached. The best skill will not grow any more.'
  else if (low === high) note = `No skill can grow past ${low}.`
  return (
    <div className="mt-2 text-xs">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="w-28 shrink-0 text-muted"><Term id="potential">Potential</Term></span>
        <span className="sr-only">{first === last ? first?.id : `${first?.id} to ${last?.id}`}</span>
        <span aria-hidden className="flex gap-1">
          {POTENTIAL_RANKS.map((rank) => (
            <span
              key={rank.id}
              className={`w-5 rounded border text-center font-semibold ${ranks.includes(rank) ? 'border-amber text-amber' : 'border-line text-muted opacity-40'}`}
            >
              {rank.id}
            </span>
          ))}
        </span>
        <span className="text-muted tabular-nums">{note}</span>
      </p>
      {opinion && <p className="mt-1 text-muted">{opinion.by} says rank {opinion.rank.id}. That can be wrong.</p>}
    </div>
  )
}
