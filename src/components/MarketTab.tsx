import { buyAsset, sellAsset, toggleDrip, type TradeQuantity } from '../engine/actions'
import { getMarketRows, getRegimeView, type MarketRow } from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import { formatMoney, formatPercent, formatShares, formatSigned } from './format'
import { RegimeBar } from './RegimeBar'
import { Sparkline } from './Sparkline'
import { Sprite } from './Sprite'

const QUANTITIES: readonly TradeQuantity[] = [1, 10, 'max']
const HEAD = 'px-3 py-2 font-normal'
const CELL = 'px-3 py-3'

export function MarketTab({ snapshot }: { snapshot: GameSnapshot }) {
  return (
    <section aria-label="Market and ETFs">
      <RegimeBar regime={getRegimeView(snapshot.state)} />
      <div className="overflow-x-auto rounded border border-line bg-panel">
        <table className="w-full min-w-[1080px] text-sm tabular-nums">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              <th scope="col" className={HEAD}>Asset</th>
              <th scope="col" className={`${HEAD} text-right`}>Price</th>
              <th scope="col" className={`${HEAD} text-right`}>60-day change</th>
              <th scope="col" className={HEAD}>60 days</th>
              <th scope="col" className={`${HEAD} text-right`}>Yield / year</th>
              <th scope="col" className={`${HEAD} text-right`}>Position</th>
              <th scope="col" className={HEAD}>DRIP</th>
              <th scope="col" className={HEAD}>Trade</th>
            </tr>
          </thead>
          <tbody>
            {getMarketRows(snapshot.state).map((row) => (
              <AssetRow key={row.def.id} row={row} />
            ))}
          </tbody>
        </table>
      </div>
      <p role="alert" className="mt-3 min-h-5 text-sm text-down">{snapshot.error}</p>
      <p className="max-w-prose text-sm text-muted">
        One market day passes each second at 1x. DRIP reinvests dividends into the same asset
        instead of paying cash.
      </p>
    </section>
  )
}

function AssetRow({ row }: { row: MarketRow }) {
  const { def } = row
  const change = formatSigned(row.change, formatPercent)
  const pnl = formatSigned(row.unrealizedPnl, formatMoney)

  return (
    <tr className="border-b border-line last:border-b-0">
      <th scope="row" className={`${CELL} text-left font-normal`}>
        <div className="flex items-center gap-3">
          <Sprite id={def.spriteId} size={36} state={row.shares > 0 ? 'active' : 'idle'} />
          <div>
            <div className="font-semibold">{def.ticker}</div>
            <div className="text-xs text-muted">{def.name}</div>
            <div className="text-xs text-muted">{def.sector}</div>
          </div>
        </div>
      </th>
      <td className={`${CELL} text-right font-semibold`}>{formatMoney(row.price)}</td>
      <td className={`${CELL} text-right whitespace-nowrap ${change.className}`}>{change.text}</td>
      <td className={CELL}>
        <Sparkline points={row.history} label={`${def.ticker} price`} />
      </td>
      <td className={`${CELL} text-right`}>{formatPercent(row.netYield)}</td>
      <td className={`${CELL} min-w-36 text-right`}>
        {row.shares > 0 ? (
          <>
            <div>{formatMoney(row.value)}</div>
            <div className="text-xs text-muted">{formatShares(row.shares)} shares</div>
            <div className={`text-xs ${pnl.className}`}>{pnl.text}</div>
          </>
        ) : (
          <span className="text-muted">None</span>
        )}
      </td>
      <td className={CELL}>
        <button
          type="button"
          role="switch"
          aria-checked={row.dripEnabled}
          aria-label={`Reinvest ${def.ticker} dividends`}
          onClick={() => gameStore.dispatch((s) => toggleDrip(s, def.id))}
          className={`w-12 rounded border py-1.5 text-xs ${
            row.dripEnabled ? 'border-amber text-amber' : 'border-line text-muted hover:bg-raised'
          }`}
        >
          {row.dripEnabled ? 'On' : 'Off'}
        </button>
      </td>
      <td className={CELL}>
        <div className="flex flex-col gap-1.5">
          <TradeButtons
            label="Buy"
            ticker={def.ticker}
            limit={row.maxBuy}
            onTrade={(quantity) => gameStore.dispatch((s) => buyAsset(s, def.id, quantity))}
          />
          <TradeButtons
            label="Sell"
            ticker={def.ticker}
            limit={row.shares}
            onTrade={(quantity) => gameStore.dispatch((s) => sellAsset(s, def.id, quantity))}
          />
        </div>
      </td>
    </tr>
  )
}

interface TradeButtonsProps {
  label: 'Buy' | 'Sell'
  ticker: string
  /** Largest quantity that can be traded now. */
  limit: number
  onTrade: (quantity: TradeQuantity) => void
}

function TradeButtons({ label, ticker, limit, onTrade }: TradeButtonsProps) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-8 text-xs text-muted">{label}</span>
      {QUANTITIES.map((quantity) => {
        const text = quantity === 'max' ? 'Max' : `${quantity}x`
        return (
          <button
            key={quantity}
            type="button"
            aria-label={`${label} ${text} ${ticker}`}
            disabled={quantity === 'max' ? limit <= 0 : limit < quantity}
            onClick={() => onTrade(quantity)}
            className="w-11 rounded border border-line py-1 text-xs hover:bg-raised disabled:opacity-35 disabled:hover:bg-transparent"
          >
            {text}
          </button>
        )
      })}
    </div>
  )
}
