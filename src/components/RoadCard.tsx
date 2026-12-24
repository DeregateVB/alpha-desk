import { WORLDS, type TabId, type WorldId } from '../data/tabs'
import { setRoadHidden } from '../engine/actions'
import { getRoadView } from '../engine/road'
import { gameStore, type GameSnapshot } from '../engine/store'
import { getTabLabel } from '../engine/worlds'
import { Meter } from './Meter'
import { Term } from './Term'

const LINK = 'text-muted underline underline-offset-2 hover:text-text'

/** The next goal for someone who is new here, on every tab of a world that has a road. */
export function RoadCard({
  snapshot,
  world,
  tab,
  onOpenTab,
}: {
  snapshot: GameSnapshot
  world: WorldId
  /** The open one. */
  tab: TabId | undefined
  onOpenTab: (id: TabId) => void
}) {
  const view = getRoadView(snapshot.state, world)
  if (!view) return null
  const { now, then, number, count, isHidden } = view
  const hide = (wanted: boolean) => gameStore.dispatch((s) => setRoadHidden(s, world, wanted))
  if (isHidden) {
    return (
      <button type="button" onClick={() => hide(false)} className={`mb-3 text-xs ${LINK}`}>
        Show the next goal
      </button>
    )
  }
  return (
    <section
      aria-label={`Next goal for ${WORLDS.find(({ id }) => id === world)?.label ?? world}`}
      className="mb-3 flex flex-wrap items-start gap-x-6 gap-y-3 rounded border border-amber bg-panel px-4 py-3 text-xs"
    >
      <div className="flex max-w-prose grow flex-col gap-1">
        <p className="text-sm">
          <span className="text-muted">
            <Term id="road">Next goal</Term> {number} of {count}:
          </span>{' '}
          <strong className="font-semibold text-amber">{now.title}</strong>
        </p>
        <p>{now.why}</p>
        {now.progress !== null && <Meter label="Saved for it" share={now.progress} tone="amber" />}
        {then && <p className="text-muted">After that: {then.title.charAt(0).toLowerCase() + then.title.slice(1)}</p>}
      </div>
      <div className="flex items-center gap-4 sm:ml-auto">
        {now.tab !== tab && (
          <button
            type="button"
            onClick={() => onOpenTab(now.tab)}
            className="rounded border border-amber px-3 py-1.5 text-amber hover:bg-raised"
          >
            Open {getTabLabel(now.tab)}
          </button>
        )}
        <button type="button" onClick={() => hide(true)} className={LINK}>
          Hide
        </button>
      </div>
    </section>
  )
}
