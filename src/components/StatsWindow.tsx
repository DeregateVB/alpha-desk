import { useMemo, type ReactNode } from 'react'
import { TICKS_PER_DAY, TICKS_PER_SECOND } from '../data/config'
import { minuteToRate } from '../engine/realTime'
import { getStatsView, type StatGroup, type StatUnit, type StatView } from '../engine/stats'
import { useGame } from '../hooks/useGame'
import { Dialog } from './Dialog'
import { formatDays, formatMinuteRate, formatMoney, formatPercent, PER } from './format'
import { Term } from './Term'

const FORMATS: Readonly<Record<StatUnit, (value: number) => string>> = {
  skill: (value) => value.toFixed(1),
  share: (value) => formatPercent(value, value < 0.1 ? 1 : 0),
  change: (value) => formatPercent(value, 1),
  times: (value) => `${value.toFixed(2)}×`,
  money: formatMoney,
  wage: (value) => `${formatMinuteRate(value)} ${PER}`,
  days: formatDays,
  count: (value) => value.toFixed(1),
  xp: (perSecond) => `${minuteToRate(perSecond * 60).toFixed(1)} ${PER}`,
  ticks: (value) => `${(value / TICKS_PER_SECOND).toFixed(1)} s`,
}

const GROUPS: readonly { id: StatGroup; title: string }[] = [
  { id: 'work', title: 'At work' },
  { id: 'person', title: 'The person' },
  { id: 'firm', title: 'What they do for the whole firm' },
]

/** With a sign. A bonus is a change already, so its value has one too. */
const formatChange = (unit: StatUnit, value: number): string =>
  `${value < 0 ? '−' : '+'}${FORMATS[unit](Math.abs(value))}`

const formatValue = ({ unit, group, value }: Pick<StatView, 'unit' | 'group' | 'value'>): string =>
  group === 'firm' ? formatChange(unit, value) : FORMATS[unit](value)

interface StatsWindowProps {
  staffId: string
  name: string
  onClose: () => void
}

/** Every stat of one person, what it does, and where each part of it comes from. */
export function StatsWindow({ staffId, name, onClose }: StatsWindowProps) {
  const { state } = useGame()
  // Once per market day is enough, because nothing here changes faster.
  const day = Math.floor(state.tick / TICKS_PER_DAY)
  const view = useMemo(() => getStatsView(state, staffId), [day, staffId])
  if (!view) return null
  return (
    <Dialog title={`Stats of ${name}`} onClose={onClose}>
      <div className="flex flex-col gap-6">
        <p className="text-xs text-muted">
          Tap a <Term id="stats">stat</Term> to see where it comes from.
          {view.known < 1 && ` You know ${name} ${Math.floor(view.known * 100)}%, so this is only as far as you know them.`}
        </p>
        {GROUPS.map(({ id, title }) => {
          const stats = view.stats.filter(({ group }) => group === id)
          if (stats.length === 0) return null
          return (
            <section key={id} aria-label={title}>
              <h3 className="mb-1 font-semibold">{title}</h3>
              <ul className="divide-y divide-line border-y border-line">
                {stats.map((stat) => (
                  <Stat key={stat.id} stat={stat} startLabel={view.startLabel} />
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </Dialog>
  )
}

function Stat({ stat, startLabel }: { stat: StatView; startLabel: string }) {
  const { label, says, unit, start, sources } = stat
  return (
    <li>
      <details className="group">
        <summary className="cursor-pointer list-none rounded py-2.5 hover:bg-raised [&::-webkit-details-marker]:hidden">
          <div className="flex items-baseline justify-between gap-4">
            <span>
              <span aria-hidden className="mr-2 inline-block text-muted group-open:rotate-90">›</span>
              {label}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{stat.isLocked ? 'Not yet' : formatValue(stat)}</span>
          </div>
          {says && <p className="mt-0.5 pl-4 text-xs text-muted">{says}</p>}
        </summary>
        <dl className="mb-3 ml-4 flex flex-col gap-1.5 border-l border-line pl-3 text-xs tabular-nums">
          {!stat.isLocked && (
            <Row label="On their own" note={startLabel}>{formatValue({ ...stat, value: start })}</Row>
          )}
          {sources.map(({ key, label: name, kind, change, isGood }) => (
            <Row key={key} label={name} note={kind}>
              <Change text={formatChange(unit, change)} isGood={isGood} />
            </Row>
          ))}
          {sources.length === 0 && <p className="text-muted">Nothing changes it now.</p>}
        </dl>
      </details>
    </li>
  )
}

function Change({ text, isGood }: { text: string; isGood: boolean | null }) {
  if (!/[1-9]/.test(text)) return <span className="text-muted">Hardly anything</span>
  return <span className={isGood === null ? '' : isGood ? 'text-up' : 'text-down'}>{text}</span>
}

function Row({ label, note, children }: { label: string; note: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>
        {label} <span className="text-muted">{note}</span>
      </dt>
      <dd className="shrink-0">{children}</dd>
    </div>
  )
}
