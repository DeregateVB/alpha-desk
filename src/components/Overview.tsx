import { getOverview, type CardFigure, type OverviewCard } from '../engine/overview'
import type { GameSnapshot } from '../engine/store'
import {
  formatDays,
  formatMinuteRate,
  formatPercent,
  formatRate,
  formatSigned,
  formatWholeMoney,
  PER,
} from './format'
import { Meter } from './Meter'
import { SavingsList } from './SavingsList'
import type { Navigation } from './screens'

interface OverviewProps {
  snapshot: GameSnapshot
  navigation: Navigation
}

/** Everything important of one world. Each card leads to the place where it can be changed. */
export function Overview({ snapshot, navigation: { world, openTab } }: OverviewProps) {
  return (
    <>
      <ul className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 wide:grid-cols-4 huge:grid-cols-5">
        {getOverview(snapshot.state, world).map((card) => (
          <li key={card.id} className="grid">
            <Card card={card} onOpen={() => openTab(card.place.tab, { page: card.place.page })} />
          </li>
        ))}
      </ul>
      <SavingsList snapshot={snapshot} world={world} />
    </>
  )
}

function Card({ card: { title, main, figures = [], bars = [], note }, onOpen }: { card: OverviewCard; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-w-0 flex-col gap-2 rounded border border-line bg-panel p-3 text-left text-xs tabular-nums hover:bg-raised"
    >
      <span className="flex w-full items-baseline justify-between gap-3">
        <span className="shrink-0 font-semibold text-amber">{title}</span>
        <span className="truncate text-muted">{main.label}</span>
      </span>
      <span className="text-lg leading-6 font-semibold"><Value figure={main} /></span>
      {figures.map((figure) => (
        <span key={figure.label} className="flex w-full justify-between gap-3">
          <span className="truncate text-muted">{figure.label}</span>
          <span className="shrink-0"><Value figure={figure} /></span>
        </span>
      ))}
      {bars.map(({ label, share }) => (
        <Meter key={label} label={label} share={share} tone="amber" />
      ))}
      {note && <span className="text-muted">{note}</span>}
    </button>
  )
}

const FORMATS: Record<CardFigure['kind'], (value: number) => string> = {
  text: String,
  count: (value) => value.toLocaleString('en-US'),
  money: formatWholeMoney,
  result: formatWholeMoney,
  rate: (value) => `${formatRate(value)} ${PER}`,
  minuteRate: (value) => `${formatMinuteRate(value)} ${PER}`,
  percent: (value) => formatPercent(value, 0),
  change: (value) => formatPercent(value, 1),
  days: formatDays,
}

function Value({ figure: { value, kind } }: { figure: CardFigure }) {
  if (typeof value === 'string') return value
  if (kind !== 'result' && kind !== 'change') return FORMATS[kind](value)
  const { text, className } = formatSigned(value, FORMATS[kind])
  return <span className={className}>{text}</span>
}
