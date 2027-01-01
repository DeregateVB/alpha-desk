import { setDeliveryShare } from '../engine/actions'
import { getCommodityViews } from '../engine/commodities'
import { getDeliveriesView, type DeliveriesView } from '../engine/selectors'
import { gameStore } from '../engine/store'
import type { GameState } from '../types/game'
import { formatAgo, formatDays, formatPercent, formatSigned, formatWholeMoney } from './format'
import { Term } from './Term'

/** What raw materials cost next to usual, and whom that helps or hurts. */
export function Commodities({ state }: { state: GameState }) {
  const views = getCommodityViews(state)
  const deliveries = getDeliveriesView(state)
  if (views.length === 0 && !deliveries) return null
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
      {deliveries && <Deliveries view={deliveries} />}
    </section>
  )
}

const signedMoney = (value: number) => {
  const { text, className } = formatSigned(value, formatWholeMoney)
  return <span className={className}>{text}</span>
}

/** Who agrees on prices for later, what runs, and how the last ones went. */
function Deliveries({ view: { share, shares, traderName, isTooSmall, contracts, results } }: { view: DeliveriesView }) {
  return (
    <div className="mt-2 border-t border-line pt-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Term id="deliveries">Delivery contracts</Term>
        <label className="flex items-center gap-2">
          Deposits up to
          <select value={share} onChange={(event) => gameStore.dispatch((s) => setDeliveryShare(s, Number(event.target.value)))} className="h-8 rounded border border-line bg-raised px-2">
            {shares.map((option) => <option key={option} value={option}>{option === 0 ? 'nothing, no contracts' : `${formatPercent(option, 0)} of your money`}</option>)}
          </select>
        </label>
        {share > 0 && <span className="text-muted">{isTooSmall ? 'Your firm is still too small for a partner' : traderName ? `${traderName} looks after them` : 'Nobody in your main team can look after them'}</span>}
      </div>
      {contracts.map(({ id, text, why, deposit, gain, daysLeft }) => (
        <p key={id} className="mt-1">{text}: {signedMoney(gain)} on {formatWholeMoney(deposit)} <span className="text-muted">{formatDays(daysLeft)} left. Why: {why}.</span></p>
      ))}
      {results.length > 0 && (
        <details className="mt-1">
          <summary className="cursor-pointer text-muted">The last {results.length}</summary>
          {results.map(({ key, text, deposit, gain, daysAgo }) => (
            <p key={key} className="mt-1">{text}: {signedMoney(gain)} on {formatWholeMoney(deposit)} <span className="text-muted">{formatAgo(daysAgo)}</span></p>
          ))}
        </details>
      )}
    </div>
  )
}
