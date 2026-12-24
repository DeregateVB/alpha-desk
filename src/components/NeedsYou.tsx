import type { WorldId } from '../data/tabs'
import { getNeeds } from '../engine/needs'
import type { GameSnapshot } from '../engine/store'
import { getHome, getPageLabel } from '../engine/worlds'
import type { Navigation } from './screens'
import { Term } from './Term'

interface NeedsYouProps {
  snapshot: GameSnapshot
  world: WorldId
  openTab: Navigation['openTab']
}

/** What waits for the player, the most urgent first. Each line leads to the place to do it. */
export function NeedsYou({ snapshot, world, openTab }: NeedsYouProps) {
  const { state } = snapshot
  // What the overview itself asks is right below.
  const all = getNeeds(state, world)
  const needs = all?.filter(({ place }) => place.tab !== getHome(world, state))
  if (!all || !needs || (needs.length === 0 && all.length > 0)) return null
  return (
    <section aria-labelledby="needs-you" className="mb-3 rounded border border-line bg-panel px-4 py-2 text-sm">
      <div className="flex flex-wrap items-baseline gap-x-4">
        <h2 id="needs-you" className="font-semibold text-amber"><Term id="needsYou">Needs you</Term></h2>
        {needs.length === 0 && <p className="text-xs text-muted">Nothing now. Everyone knows what to do.</p>}
      </div>
      {needs.length > 0 && (
        <ul>
          {needs.map(({ id, text, place }) => (
            <li key={id} className="border-t border-line first:border-t-0">
              <button
                type="button"
                onClick={() => openTab(place.tab, { page: place.page })}
                className="flex w-full flex-wrap justify-between gap-x-6 py-2 text-left hover:bg-raised"
              >
                {text}
                <span className="text-amber">Go to {getPageLabel(place)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
