import type { MapNode } from './map'
import { NEXT_STEPS, PARKED } from './next'
import { STATES } from './states'

/** What gets built next, in order. */
export function NextList({ nodes }: { nodes: readonly MapNode[] }) {
  const byNo = new Map(nodes.map((node) => [node.no, node]))
  return (
    <div className="mt-4">
      <p className="max-w-prose text-sm">
        First the trading firm and the company, until both are fun on their own. You can change the order at any time.
      </p>
      <ol className="mt-6 flex flex-col gap-6">
        {NEXT_STEPS.map(({ title, goal, points }, i) => (
          <li key={title} className="rounded border border-line bg-panel p-4">
            <h2 className="text-lg font-semibold text-amber">{i + 1}. {title}</h2>
            <p className="mt-1 max-w-prose text-sm text-muted">{goal}</p>
            <ul className="mt-3 flex flex-col gap-3">
              {points.map(({ no, todo }) => {
                const node = byNo.get(no)
                if (!node) return null
                const { label, sign, text } = STATES[node.is]
                return (
                  <li key={no} className="text-sm">
                    <a href={`#${no}`} className="font-semibold hover:text-amber">
                      {/* What is in the game already only gets better here. */}
                      {node.is !== 'game' && <span className={text} role="img" aria-label={label}>{sign} </span>}
                      <span className="text-muted underline underline-offset-2">{no}</span> {node.name}
                    </a>
                    <p className="max-w-prose text-muted">{todo}</p>
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm text-muted">
        Later, once both are done:{' '}
        {PARKED.flatMap((no) => byNo.get(no) ?? []).map(({ no, name }, i) => (
          <span key={no}>
            {i > 0 && ', '}
            <a href={`#${no}`} className="underline underline-offset-2 hover:text-text">{name}</a>
          </span>
        ))}
        .
      </p>
    </div>
  )
}
