import type { TabId, WorldId } from '../data/tabs'
import { getHappening } from '../engine/happenings'
import type { GameSnapshot } from '../engine/store'
import { Contributions } from './Contributions'
import { formatMoney, formatSigned } from './format'

interface Props {
  snapshot: GameSnapshot
  world: WorldId
  onOpenTab: (id: TabId) => void
}

/** What the team did last, who did it and who helped, in view on every tab. */
export function JustHappened({ snapshot, world, onOpenTab }: Props) {
  const happening = getHappening(snapshot.state, world)
  if (!happening) return null
  const { key, text, money, parts, tab } = happening
  const result = formatSigned(money, formatMoney)
  return (
    <button
      type="button"
      onClick={() => onOpenTab(tab)}
      className="flex w-full items-baseline gap-3 pb-2 text-left text-xs text-muted hover:text-text"
    >
      <span className="font-semibold text-amber">Team</span>
      <span key={key} className="just-happened flex min-h-8 min-w-0 grow flex-col gap-x-4 tabular-nums sm:min-h-4 sm:flex-row">
        <span className="truncate text-text">
          {text} <span className={result.className}>{result.text}</span>
        </span>
        <span className="truncate"><Contributions parts={parts} /></span>
      </span>
    </button>
  )
}
