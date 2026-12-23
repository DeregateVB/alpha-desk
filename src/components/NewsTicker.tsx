import { getActiveNews } from '../engine/news'
import type { GameSnapshot } from '../engine/store'
import { NewsTone } from './NewsTone'

/** The latest headline, in view on every tab. Opens the news. */
export function NewsTicker({ snapshot, onOpen }: { snapshot: GameSnapshot; onOpen: () => void }) {
  const [latest, ...others] = getActiveNews(snapshot.state)
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-baseline gap-3 py-2 text-left text-xs text-muted hover:text-text"
    >
      <span className="font-semibold text-amber">News</span>
      {latest ? (
        <span className="grow truncate">
          <NewsTone tone={latest.tone}>{latest.targetName}</NewsTone>
          <span className="text-text">: {latest.title}</span>
        </span>
      ) : (
        <span className="grow">Quiet markets</span>
      )}
      {others.length > 0 && <span className="whitespace-nowrap">+{others.length} more</span>}
    </button>
  )
}
