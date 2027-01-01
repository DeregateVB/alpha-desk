import { getCommodityViews } from '../engine/commodities'
import type { GameState } from '../types/game'
import { formatPercent, formatSigned } from './format'
import { Term } from './Term'

/** What raw materials cost next to usual, and whom that helps or hurts. */
export function Commodities({ state }: { state: GameState }) {
  const views = getCommodityViews(state)
  if (views.length === 0) return null
  return (
    <section aria-label="Raw materials" className="mb-3 rounded border border-line bg-panel px-4 py-2 text-xs tabular-nums">
      <div className="flex flex-wrap gap-x-5 gap-y-1">
        <Term id="commodities">Raw materials</Term>
        {views.map(({ goodId, name, change }) => {
          const signed = formatSigned(change, (value) => formatPercent(value, 0))
          return <span key={goodId}>{name} <span className={signed.className}>{signed.text}</span></span>
        })}
        <span className="text-muted">next to usual</span>
      </div>
      {views.map(({ goodId, note }) => note && <p key={goodId} className="mt-1 text-muted">{note}.</p>)}
    </section>
  )
}
