import type { RankingView, RankView } from '../engine/teamRanking'
import { formatDays, formatPercent, formatSigned, formatWholeMoney, PER } from './format'
import { Section } from './Section'

const MOVES = { up: { sign: '▲', text: 'up since the last round', tone: 'text-up' }, down: { sign: '▼', text: 'down since the last round', tone: 'text-down' } }

/** Which team does best, the main one included. */
export function TeamRanking({ ranking: { rows, daysLeft } }: { ranking: RankingView }) {
  const isOpen = rows.some(({ place }) => place !== null)
  return (
    <Section title="Which team does best" help="teamRanking">
      <div className="rounded border border-line bg-panel text-sm">
        <ol className="divide-y divide-line">
          {rows.map((row) => <Row key={row.id} row={row} />)}
        </ol>
        <p className="border-t border-line px-4 py-2 text-xs text-muted">
          {isOpen ? 'The next round ends' : 'The first round ends'} in {formatDays(Math.max(1, daysLeft))}. What counts is what a team earned with shares for each trader and analyst.
        </p>
      </div>
    </Section>
  )
}

function Row({ row: { name, isMain, place, moved, perMinute, perPerson, share, best, wins } }: { row: RankView }) {
  const move = moved > 0 ? MOVES.up : moved < 0 ? MOVES.down : null
  const gain = perPerson === null ? null : formatSigned(perPerson, formatWholeMoney)
  const notes = [
    isMain ? 'Led by you' : 'Leads itself',
    best && `mostly ${best} lately`,
    wins > 0 && `${wins} ${wins === 1 ? 'round' : 'rounds'} won`,
  ].filter(Boolean)
  return (
    <li className="flex items-baseline gap-3 px-4 py-3 tabular-nums">
      <span className={`w-5 shrink-0 text-lg font-semibold ${place === 1 ? 'text-amber' : 'text-muted'}`}>{place ?? '–'}</span>
      <span className="min-w-0 grow">
        <span className="flex justify-between gap-3">
          <span className="truncate font-semibold">
            {name}
            {move && <span className={`ml-2 text-xs ${move.tone}`} title={move.text} aria-label={move.text} role="img">{move.sign}</span>}
          </span>
          {gain ? <span className={`shrink-0 ${gain.className}`}>{gain.text} {PER} each</span> : <span className="shrink-0 text-xs text-muted">Not counted yet</span>}
        </span>
        <span className="flex justify-between gap-3 text-xs text-muted">
          <span>{notes.join(', ')}</span>
          {perMinute !== null && <span className="shrink-0">{formatWholeMoney(perMinute)} {PER} in all</span>}
        </span>
        {perPerson !== null && (
          <span className="mt-1.5 block h-1 bg-line" title={`${formatPercent(share, 0)} of the best team`}>
            <span className="block h-full bg-amber" style={{ width: `${share * 100}%` }} />
          </span>
        )}
      </span>
    </li>
  )
}
