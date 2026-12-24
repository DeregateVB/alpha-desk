import type { ReactNode } from 'react'
import type { WorldId } from '../data/tabs'
import { getBriefingView } from '../engine/briefingView'
import { getNeeds } from '../engine/needs'
import { getSavingsView } from '../engine/savingsView'
import type { GameSnapshot } from '../engine/store'
import { formatDays, formatWholeMoney } from './format'

interface ShortLinesProps {
  snapshot: GameSnapshot
  world: WorldId
  /** Shows all of it. */
  onOpen: () => void
}

/** What the first tab of a world shows in full, as one short line each on every other tab. */
export function ShortLines({ snapshot: { state }, world, onOpen }: ShortLinesProps) {
  const [first, ...others] = getNeeds(state, world) ?? []
  const savings = getSavingsView(state, world)
  const briefing = getBriefingView(state, world)
  return (
    <div className="flex flex-wrap gap-x-8 text-xs text-muted tabular-nums">
      {first && (
        <Line title="Needs you" onOpen={onOpen}>
          <span className="text-text">{first.text}</span>
          {others.length > 0 && ` +${others.length} more`}
        </Line>
      )}
      {briefing && (
        <Line title="Briefing" onOpen={onOpen}>What happened in the last {formatDays(briefing.days)}</Line>
      )}
      {savings && savings.goals.length > 0 && (
        <Line title="Savings list" onOpen={onOpen}>
          {formatWholeMoney(savings.kept)} of {formatWholeMoney(savings.target)} saved
        </Line>
      )}
    </div>
  )
}

function Line({ title, onOpen, children }: { title: string; onOpen: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onOpen} className="flex max-w-full items-baseline gap-3 pb-2 text-left hover:text-text">
      <span className="shrink-0 font-semibold text-amber">{title}</span>
      <span className="truncate">{children}</span>
    </button>
  )
}
