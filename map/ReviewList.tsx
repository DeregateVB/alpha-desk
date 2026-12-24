import type { MapNode } from './map'
import { ReviewBox } from './PointRow'
import { PHASE_IDS, PHASES } from './states'

/** Where the player only watches or clicks without a reason, in the order of a long game. */
export function ReviewList({ nodes }: { nodes: readonly MapNode[] }) {
  const numbers = new Set(nodes.map(({ no }) => no))
  return (
    <div className="mt-4">
      <p className="max-w-prose text-sm">
        These are suggestions, and nothing in the game has changed yet. Say the numbers you like, such as “yes to 2.3.1”.
      </p>
      {PHASE_IDS.map((phase) => {
        const found = nodes.flatMap(({ no, name, review }) => (review?.phase === phase ? [{ no, name, review }] : []))
        // Chores first, because they annoy the most.
        const sorted = [...found].sort((a, b) => a.review.kind.localeCompare(b.review.kind))
        return (
          <section key={phase} className="mt-8">
            <h2 className="text-lg font-semibold text-amber">{PHASES[phase].label}</h2>
            <p className="mt-1 max-w-prose text-sm text-muted">{PHASES[phase].goal}</p>
            <ul className="mt-3 grid items-start gap-4 lg:grid-cols-2">
              {sorted.map(({ no, name, review }) => (
                <li key={no}>
                  <h3 className="text-sm font-semibold">
                    <a href={`#${no}`} className="text-muted underline underline-offset-2 hover:text-text">{no}</a> {name}
                  </h3>
                  <ReviewBox review={review} numbers={numbers} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
