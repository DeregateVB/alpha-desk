import type { MemoriesView } from '../engine/memories'
import { formatAgo, formatPercent } from './format'
import { Term } from './Term'

/** The stocks that somebody cannot forget, and what that does to them. */
export function Memories({ view: { nature, list } }: { view: MemoriesView }) {
  return (
    <section aria-label="Memories" className="flex flex-col gap-1 text-xs">
      <p>
        <Term id="memories">Remembers</Term>
        <span className="text-muted">. {nature}.</span>
      </p>
      <ul className="flex flex-col gap-1">
        {list.map(({ assetId, name, gain, daysAgo, pull }) => (
          <li key={assetId}>
            <span className={gain > 0 ? 'text-up' : 'text-down'}>
              {gain > 0 ? 'Made' : 'Lost'} {formatPercent(Math.abs(gain), 0)}
            </span>{' '}
            with {name}
            <span className="text-muted">
              , {formatAgo(daysAgo)}. It looks {formatPercent(Math.abs(pull), 1)} {pull > 0 ? 'better' : 'worse'} to them.
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
