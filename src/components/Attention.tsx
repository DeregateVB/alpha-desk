import { setJobSetting } from '../engine/actions'
import type { AdvisedByView } from '../engine/adviceView'
import type { AttentionView, BackedByView, SettingView } from '../engine/backingView'
import type { ProgramView } from '../engine/engineerView'
import type { SupportedByView } from '../engine/officeTimeView'
import type { CaredByView } from '../engine/hrTimeView'
import type { WatchedByView } from '../engine/watchingView'
import { gameStore } from '../engine/store'
import { formatPercent, formatWholeMoney } from './format'
import { Term } from './Term'

/** How fine the slider is, from -1 to 1. */
const STEP = 0.25

/** The one thing that the player sets for a job: a slider between two ways to work. */
export function JobSetting({ staffId, setting }: { staffId: string; setting: SettingView }) {
  const { name, value, less, more, description } = setting
  return (
    <div className="flex max-w-md flex-col gap-1 text-xs">
      <div className="flex justify-between gap-3">
        <span className={value < 0 ? 'text-amber' : 'text-muted'}>{less}</span>
        <span className={value > 0 ? 'text-amber' : 'text-muted'}>{more}</span>
      </div>
      <input
        type="range"
        aria-label={name}
        aria-valuetext={value === 0 ? 'In the middle' : `${formatPercent(Math.abs(value), 0)} toward ${value > 0 ? more : less}`}
        min={-1}
        max={1}
        step={STEP}
        value={value}
        onChange={(event) => {
          const next = Number(event.target.value)
          gameStore.dispatch((s) => setJobSetting(s, staffId, next))
        }}
        className="h-6 w-full accent-amber"
      />
      <p className="text-muted">{description}</p>
    </div>
  )
}

/** What the list is called for each job, and what it means that somebody is away. */
const WORDS = {
  backing: { title: 'Backs these traders', away: 'Until they are back, all traders share the money alike.' },
  advice: { title: 'Their time goes to', away: 'Until they are back, nobody gets their help.' },
  officeTime: { title: 'Looks after', away: 'Until they are back, nobody gets their help.' },
  dealTime: { title: 'Their time goes to', away: 'Until they are back, sellers wait and nobody looks for new deals.' },
  engineerTime: { title: 'Their time goes to', away: 'Until they are back, machines and programs only do half as much, and nobody tries out new numbers.' },
  clientTime: { title: 'Their time goes to', away: 'Until they are back, clients trust you a little less each day and come by chance.' },
  hrTime: { title: 'Their time goes to', away: 'Until they are back, nobody gets their help and new people come by chance.' },
  watching: { title: 'Checks the orders of', away: 'Until they are back, nobody checks any orders.' },
} as const

/** Who gets how much of somebody's attention. */
export function AttentionList({ view: { termId, attention, free, isAway: isGone, traders } }: { view: AttentionView }) {
  if (traders.length === 0) return <p className="text-xs text-muted">Has nobody to look after yet.</p>
  const { title, away } = WORDS[termId]
  return (
    <div className="text-xs">
      <h4 className="mb-2 text-muted">
        <Term id={termId}>{title}</Term>{free > 0 && `, ${free} of ${attention} parts free`}
      </h4>
      {isGone && <p className="mb-2 text-amber">Away now. {away}</p>}
      {termId === 'watching' && free === attention && !isGone && <p className="mb-2 text-muted">Trusts everyone now.</p>}
      <ul className={`flex flex-col gap-2 ${isGone ? 'opacity-60' : ''}`}>
        {traders.map(({ id, name, units, reason, limit, help, checked, isAway }) => (
          <li key={id}>
            <span className="flex items-center gap-2">
              <span className="min-w-0 grow truncate">{name}</span>
              <Parts units={units} total={attention} />
              <span className="w-16 shrink-0 text-right tabular-nums">
                {limit !== null && formatWholeMoney(limit)}
                {checked !== undefined && checked > 0 && formatPercent(checked, 0)}
                {help !== null && help > 0 && `+${formatPercent(help, 0)}`}
              </span>
            </span>
            {(isAway || reason) && <span className="text-muted">{isAway ? 'Away' : reason}</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** One line for a trader who has a program from the systems engineer. */
export function ProgrammedBy({ program: { engineer, book, time } }: { program: ProgramView }) {
  return (
    <p className="text-xs">
      <Term id="traderProgram">Program by</Term> {engineer}
      <span className="text-muted">
        : handles {formatPercent(book, 0)} more money, and studies a trade in {formatPercent(time, 0)} less time.
      </span>
    </p>
  )
}

/** One line for anybody whom the office manager looks after. */
export function SupportedBy({ supported: { manager, effect } }: { supported: SupportedByView }) {
  return (
    <p className="text-xs">
      <Term id="officeTime">Kept going by</Term> {manager}
      <span className="text-muted">: {effect}.</span>
    </p>
  )
}

/** One line for anybody with a desk in a room of a large building. */
export function SitsIn({ room, changes }: { room: string; changes: readonly string[] }) {
  return (
    <p className="text-xs">
      <Term id="rooms">Sits in</Term> {room}
      {changes.length > 0 && <span className="text-muted">: {changes.join(', ')}.</span>}
    </p>
  )
}

/** One line for anybody whom the HR manager has time for. */
export function CaredBy({ cared: { manager, lesson } }: { cared: CaredByView }) {
  return (
    <p className="text-xs">
      <Term id="hrTime">Looked after by</Term> {manager}
      <span className="text-muted">: learns {formatPercent(lesson, 0)} faster.</span>
    </p>
  )
}

/** One line for a trader whose orders are checked. */
export function WatchedBy({ watched: { officer, checked } }: { watched: WatchedByView }) {
  return (
    <p>
      <Term id="watching">Checked by</Term> {officer}
      <span className="text-muted">: {formatPercent(checked, 0)} of their orders.</span>
    </p>
  )
}

/** One line for a trader whom analysts help. */
export function AdvisedBy({ advised: { names, help, lessons } }: { advised: AdvisedByView }) {
  return (
    <p>
      <Term id="advice">Helped by</Term> {names.join(' and ')}
      <span className="text-muted">
        : judges {formatPercent(help, 0)} closer to top skill{lessons >= 0.005 && ` and learns ${formatPercent(lessons, 0)} faster`}.
      </span>
    </p>
  )
}

function Parts({ units, total }: { units: number; total: number }) {
  return (
    <span className="flex shrink-0 gap-0.5" role="img" aria-label={`${units} of ${total} parts`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-2.5 w-1.5 rounded-sm ${i < units ? 'bg-amber' : 'bg-line'}`} />
      ))}
    </span>
  )
}

/** One line for a trader who is backed. */
export function BackedBy({ backed: { leader, book, lessons, reason } }: { backed: BackedByView }) {
  return (
    <p>
      <Term id="backing">Backed by</Term> {leader}
      <span className="text-muted">
        : handles {formatPercent(book, 0)} more and learns {formatPercent(lessons, 0)} faster.{reason && ` ${reason}.`}
      </span>
    </p>
  )
}
