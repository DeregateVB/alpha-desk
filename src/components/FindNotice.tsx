import { getLatestFind } from '../engine/scoutingView'
import type { GameSnapshot } from '../engine/store'

/** One line on every tab while an analyst waits for an answer. */
export function FindNotice({ snapshot, onOpen }: { snapshot: GameSnapshot; onOpen: () => void }) {
  const find = getLatestFind(snapshot.state)
  if (!find) return null
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-baseline gap-3 pb-2 text-left text-xs text-muted hover:text-text"
    >
      <span className="font-semibold text-amber">Tip</span>
      <span className="grow truncate text-text">
        {find.analystName} found a small company: {find.companyName}
      </span>
      {find.count > 1 && <span className="whitespace-nowrap">+{find.count - 1} more</span>}
    </button>
  )
}
