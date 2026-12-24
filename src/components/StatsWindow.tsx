import { useMemo, useState, type ReactNode } from 'react'
import { TICKS_PER_DAY } from '../data/config'
import type { LearnedView } from '../engine/mistakes'
import type { ProofView } from '../engine/proof'
import { PERK_KINDS, type StatGroup, type StatsReader, type StatView } from '../engine/stats'
import { useGame } from '../hooks/useGame'
import { Dialog } from './Dialog'
import { formatAgo, formatPercent } from './format'
import { topicHint } from './hints'
import { formatStat, formatStatChange } from './statFormat'
import { Term } from './Term'

const GROUPS: readonly StatGroup[] = ['work', 'person', 'firm']

interface StatsButtonProps {
  name: string
  /** All stats of the person. Null if they have left. */
  read: StatsReader
  className: string
}

/** Opens the stats of one person, whatever they work as. */
export function StatsButton({ name, read, className }: StatsButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-label={`Stats of ${name}`}
        {...topicHint('stats')}
        onClick={() => setIsOpen(true)}
        className={className}
      >
        Stats
      </button>
      {isOpen && <StatsWindow name={name} read={read} onClose={() => setIsOpen(false)} />}
    </>
  )
}

interface StatsWindowProps extends Pick<StatsButtonProps, 'name' | 'read'> {
  onClose: () => void
}

function StatsWindow({ name, read, onClose }: StatsWindowProps) {
  return (
    <Dialog title={`Stats of ${name}`} onClose={onClose}>
      <Stats name={name} read={read} />
    </Dialog>
  )
}

/** Every stat of one person, what it does, and where each part of it comes from. */
export function Stats({ name, read }: Pick<StatsButtonProps, 'name' | 'read'>) {
  const { state } = useGame()
  // Once per market day is enough, because nothing here changes faster.
  const day = Math.floor(state.tick / TICKS_PER_DAY)
  const view = useMemo(() => read(state), [day, name])
  if (!view) return null
  return (
    <div className="@container flex flex-col gap-6">
      <p className="text-xs text-muted">
        Tap a <Term id="stats">stat</Term> to see where it comes from.
        {view.known < 1 && ` You know ${name} ${Math.floor(view.known * 100)}%, so this is only as far as you know them.`}
      </p>
      {view.proof.length > 0 && <Proof perks={view.proof} />}
      {view.learned.length > 0 && <Learned lessons={view.learned} />}
      <div className="grid items-start gap-6 @3xl:grid-cols-2">
        {GROUPS.map((id) => {
          const stats = view.stats.filter(({ group }) => group === id)
          if (stats.length === 0) return null
          return (
            <section key={id} aria-label={view.titles[id]}>
              <h3 className="mb-1 font-semibold">{view.titles[id]}</h3>
              <ul className="divide-y divide-line border-y border-line">
                {stats.map((stat) => (
                  <Stat key={stat.id} stat={stat} />
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}

/** What perks changed about real trades. */
function Proof({ perks }: { perks: readonly ProofView[] }) {
  return (
    <section aria-label="Seen in real trades">
      <h3 className="mb-1 font-semibold">
        <Term id="proof">Seen in real trades</Term>
      </h3>
      <ul className="divide-y divide-line border-y border-line">
        {perks.map(({ id, name, kind, seen }) => (
          <li key={id} className="py-2.5">
            <p>
              {name} <span className="text-xs text-muted">{PERK_KINDS[kind]}</span>
            </p>
            {seen.map(({ id: what, text, isGood, ticker, daysAgo }) => (
              <p key={what} className="mt-0.5 flex items-baseline justify-between gap-4 text-xs">
                <span className={isGood === null ? '' : isGood ? 'text-up' : 'text-down'}>{text}</span>
                <span className="shrink-0 text-muted tabular-nums">
                  Last: {ticker}, {formatAgo(daysAgo)}
                </span>
              </p>
            ))}
            {seen.length === 0 && <p className="mt-0.5 text-xs text-muted">Has not changed a trade yet.</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** What their own mistakes have taught. */
function Learned({ lessons }: { lessons: readonly LearnedView[] }) {
  return (
    <section aria-label="Learned from mistakes">
      <h3 className="mb-1 font-semibold">
        <Term id="mistakes">Learned from mistakes</Term>
      </h3>
      <ul className="divide-y divide-line border-y border-line">
        {lessons.map(({ id, name, lesson, times, share }) => (
          <li key={id} className="flex items-baseline justify-between gap-4 py-2.5">
            <span>
              {name} <span className="block text-xs text-muted">{lesson}.</span>
            </span>
            <span className="shrink-0 text-right text-xs text-muted tabular-nums">
              {times === 1 ? 'Once' : `${times} times`}
              <span className="block">{formatPercent(share, 0)} learned</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Stat({ stat }: { stat: StatView }) {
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
            <span className="shrink-0 font-semibold tabular-nums">{stat.isLocked ? 'Not yet' : formatStat(stat)}</span>
          </div>
          {says && <p className="mt-0.5 pl-4 text-xs text-muted">{says}</p>}
        </summary>
        <dl className="mb-3 ml-4 flex flex-col gap-1.5 border-l border-line pl-3 text-xs tabular-nums">
          {!stat.isLocked && (
            <Row label={stat.startLabel} note={stat.startNote}>{formatStat({ ...stat, value: start })}</Row>
          )}
          {sources.map(({ key, label: name, kind, change, isGood }) => (
            <Row key={key} label={name} note={kind}>
              <Change text={formatStatChange(unit, change)} isGood={isGood} />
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
