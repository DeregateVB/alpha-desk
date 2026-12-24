import { useState } from 'react'
import type { TabId, WorldId } from '../data/tabs'
import { closeBriefing } from '../engine/actions'
import { getBriefingView, type BriefingView } from '../engine/briefingView'
import { gameStore, type GameSnapshot } from '../engine/store'
import { getTabLabel } from '../engine/worlds'
import { formatDays, formatPercent, formatRate, formatSigned, formatWholeMoney } from './format'
import { NewsTone } from './NewsTone'
import type { Place } from './screens'
import { Term } from './Term'

const BUTTON = 'rounded border border-line px-3 py-1 hover:bg-raised'
const HEADING = 'mb-2 text-xs text-muted'

interface Props {
  snapshot: GameSnapshot
  world: WorldId
  /** One line at first, where the player came for something else. */
  startsFolded: boolean
  onOpenTab: (id: TabId, place: Place) => void
  onOpenWorld: (id: WorldId) => void
}

/** The report for a player who comes back. It folds up when it sends the player to a tab. */
export function Briefing({ snapshot, world, startsFolded, onOpenTab, onOpenWorld }: Props) {
  const [isFolded, setFolded] = useState(startsFolded)
  const view = getBriefingView(snapshot.state, world)
  if (!view) return null

  const close = () => {
    setFolded(false)
    gameStore.dispatch(closeBriefing)
  }
  return (
    <section aria-label="Briefing" className={`mb-3 rounded border border-line bg-panel px-4 ${isFolded ? 'py-1 text-xs' : 'py-4 text-sm'}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="font-semibold text-amber"><Term id="briefing">Briefing</Term></h2>
        <p className="grow text-muted tabular-nums">
          The last {formatDays(view.days)}
          {isFolded && view.decisions.length > 0 && `, ${view.decisions.length} to decide`}
        </p>
        <button type="button" aria-expanded={!isFolded} onClick={() => setFolded(!isFolded)} className={BUTTON}>
          {isFolded ? 'Show' : 'Fold up'}
        </button>
        <button type="button" onClick={close} className={BUTTON}>
          Done
        </button>
      </div>
      {!isFolded && (
        <div className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-3">
          <Results view={view} />
          <div>
            <h3 className={HEADING}>What happened</h3>
            {view.highlights.length === 0 && <p>Nothing special.</p>}
            <ul className="space-y-1.5">
              {view.highlights.map(({ key, text, tone }) => (
                <li key={key}>
                  <NewsTone tone={tone} isStory>{text}</NewsTone>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className={HEADING}>Needs you</h3>
            {view.decisions.length === 0 && <p>Nothing. Everyone knows what to do.</p>}
            <ul className="space-y-3">
              {view.decisions.map(({ id, text, place: { tab, page } }) => (
                <li key={id}>
                  <p>{text}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setFolded(true)
                      onOpenTab(tab, { page })
                    }}
                    className="text-amber hover:underline"
                  >
                    Go to {getTabLabel(tab)}
                  </button>
                </li>
              ))}
            </ul>
            {view.elsewhere.map(({ world: other, label, decisions }) => (
              <button
                key={other}
                type="button"
                onClick={() => onOpenWorld(other)}
                className="mt-3 text-left text-amber hover:underline"
              >
                {label}: {decisions} more to decide
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

const FORMATS: Record<BriefingView['figures'][number]['kind'], (value: number) => string> = {
  money: formatWholeMoney,
  rate: formatRate,
  growth: formatPercent,
}

function Results({ view }: { view: BriefingView }) {
  return (
    <div>
      <h3 className={HEADING}>Results</h3>
      <dl className="space-y-1.5 tabular-nums">
        {view.figures.map(({ id, label, kind, value, change }) => (
          <div key={id} className="flex justify-between gap-4">
            <dt>{label}</dt>
            <dd className="text-right whitespace-nowrap">
              {kind !== 'growth' && FORMATS[kind](value)}{' '}
              {change !== null && (
                <Change value={change} format={FORMATS[kind]} />
              )}
            </dd>
          </div>
        ))}
        {view.people.map(({ id, name, earned }) => (
          <div key={id} className="flex justify-between gap-4">
            <dt>
              {name} {earned > 0 ? 'earned the most' : 'lost the most'}
            </dt>
            <dd>
              <Change value={earned} format={formatWholeMoney} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Change({ value, format }: { value: number; format: (value: number) => string }) {
  const { text, className } = formatSigned(value, (abs) => format(abs))
  return <span className={className}>{text}</span>
}
