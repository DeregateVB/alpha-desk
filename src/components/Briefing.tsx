import type { WorldId } from '../data/tabs'
import { closeBriefing } from '../engine/actions'
import { getBriefingView, type BriefingView } from '../engine/briefingView'
import { gameStore, type GameSnapshot } from '../engine/store'
import { formatDays, formatPercent, formatRate, formatSigned, formatWholeMoney } from './format'
import { NewsTone } from './NewsTone'
import { Term } from './Term'

const BUTTON = 'rounded border border-line px-3 py-1 hover:bg-raised'
const HEADING = 'mb-2 text-xs text-muted'

/** The report for a player who comes back. */
export function Briefing({ snapshot, world }: { snapshot: GameSnapshot; world: WorldId }) {
  const view = getBriefingView(snapshot.state, world)
  if (!view) return null
  const own = view.highlights.filter(({ isOwnPeople }) => isOwnPeople)
  const rest = view.highlights.filter(({ isOwnPeople }) => !isOwnPeople)
  return (
    <section aria-label="Briefing" className="mb-3 rounded border border-line bg-panel px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="font-semibold text-amber"><Term id="briefing">Briefing</Term></h2>
        <p className="grow text-muted tabular-nums">The last {formatDays(view.days)}</p>
        <button type="button" onClick={() => gameStore.dispatch(closeBriefing)} className={BUTTON}>
          Done
        </button>
      </div>
      <div className="mt-3 grid gap-x-8 gap-y-5 md:grid-cols-2">
        <Results view={view} />
        <div className="flex flex-col gap-4">
          {own.length > 0 && <Happened title="Your people" highlights={own} />}
          <Happened title={own.length > 0 ? 'Everything else' : 'What happened'} highlights={rest} />
        </div>
      </div>
    </section>
  )
}

function Happened({ title, highlights }: { title: string; highlights: BriefingView['highlights'] }) {
  return (
    <div>
      <h3 className={HEADING}>{title}</h3>
      {highlights.length === 0 && <p>Nothing special.</p>}
      <ul className="space-y-1.5">
        {highlights.map(({ key, text, tone }) => (
          <li key={key}>
            <NewsTone tone={tone} isStory>{text}</NewsTone>
          </li>
        ))}
      </ul>
    </div>
  )
}

const FORMATS: Record<BriefingView['figures'][number]['kind'], (value: number) => string> = {
  money: formatWholeMoney,
  rate: formatRate,
  growth: formatPercent,
}

function Results({ view }: { view: BriefingView }) {
  if (view.figures.length + view.people.length === 0) return null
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
            <dd className="whitespace-nowrap">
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
