import { useMemo } from 'react'
import { TICKS_PER_DAY } from '../data/config'
import type { StatChange } from '../engine/stats'
import { formatStat } from './statFormat'
import { useGame } from '../hooks/useGame'

interface DeltasProps {
  /** Reads what would change. Asked again once a day. */
  read: () => StatChange[]
  /** What the two values are, such as "now" and "afterwards". */
  words: readonly [string, string]
  /** Changes with whatever `read` is about. */
  id: string
}

/** Stats before and after, only the ones that differ. */
export function Deltas({ read, words: [was, becomes], id }: DeltasProps) {
  const { state } = useGame()
  const day = Math.floor(state.tick / TICKS_PER_DAY)
  const changes = useMemo(read, [day, id])
  const rows = changes
    .map(({ stat, from }) => ({ stat, before: formatStat({ ...stat, value: from }), after: formatStat(stat) }))
    .filter(({ before, after }) => before !== after)
  if (rows.length === 0) return <p className="mt-1 text-muted">Changes none of their stats right now.</p>
  return (
    <dl className="mt-1 tabular-nums">
      {rows.map(({ stat, before, after }) => (
        <div key={stat.id} className="flex flex-wrap gap-x-2">
          <dt className="text-muted">{stat.label}</dt>
          <dd>{was} {before}, {becomes} <span className="font-semibold">{after}</span></dd>
        </div>
      ))}
    </dl>
  )
}
