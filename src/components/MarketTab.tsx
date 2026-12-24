import { useState } from 'react'
import { SECTORS } from '../data/sectors'
import { buyAsset, sellAsset, toggleDrip, type TradeQuantity } from '../engine/actions'
import { isDevMode } from '../engine/devMode'
import {
  getMarketRows,
  getRegimeView,
  MARKET_SORTS,
  matchesSearch,
  type MarketRow,
} from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import {
  formatGrowth,
  formatMoney,
  formatPercent,
  formatShareRate,
  formatShares,
  formatSigned,
  HISTORY_SPAN,
  PER,
  PER_LONG,
} from './format'
import { hint } from './hints'
import { RegimeBar } from './RegimeBar'
import { Sparkline } from './Sparkline'
import { Sprite } from './Sprite'
import { Term } from './Term'

const QUANTITIES: readonly TradeQuantity[] = [1, 10, 'max']
/** What the list can be narrowed to, besides a sector. */
const VIEWS: readonly { id: string; label: string; shows: (row: MarketRow) => boolean }[] = [
  { id: 'all', label: 'All assets', shows: () => true },
  { id: 'owned', label: 'Owned', shows: (row) => row.shares > 0 },
  { id: 'funds', label: 'Funds', shows: (row) => row.def.kind === 'etf' },
  ...SECTORS.map(({ id }) => ({ id, label: id, shows: (row: MarketRow) => row.def.sector === id })),
]
const SHOWN_REASONS = 2
/** Rows at first, and how many more each click brings. */
const PAGE_SIZE = 30
const FIELD = 'rounded border border-line bg-raised px-2 py-1.5 text-text'
const HEAD = 'px-3 py-2 font-normal'
const CELL = 'px-3 py-3'

interface MarketTabProps {
  snapshot: GameSnapshot
  onOpenCompany: (id: string) => void
}

export function MarketTab({ snapshot, onOpenCompany }: MarketTabProps) {
  const [viewId, setViewId] = useState('all')
  const [sortId, setSortId] = useState('size')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const shows = VIEWS.find(({ id }) => id === viewId)?.shows ?? (() => true)
  const compare = MARKET_SORTS.find(({ id }) => id === sortId)?.compare
  const rows = getMarketRows(snapshot.state)
    .filter((row) => shows(row) && matchesSearch(row, search))
    .sort(compare)
  const canTrade = isDevMode()
  return (
    <section aria-label="Market and ETFs">
      <RegimeBar regime={getRegimeView(snapshot.state)} />
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        <label className="flex items-center gap-2">
          Show
          <select value={viewId} onChange={(event) => setViewId(event.target.value)} className={FIELD}>
            {VIEWS.map(({ id, label }) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Sort by
          <select value={sortId} onChange={(event) => setSortId(event.target.value)} className={FIELD}>
            {MARKET_SORTS.map(({ id, label }) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Find
          <input
            type="search"
            value={search}
            placeholder="Name or ticker"
            onChange={(event) => setSearch(event.target.value)}
            className={FIELD}
          />
        </label>
        <span className="tabular-nums"><Term id="stocks">{rows.length} listed</Term></span>
      </div>
      <div className="overflow-x-auto rounded border border-line bg-panel">
        <table className="w-full min-w-[1180px] text-sm tabular-nums">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              <th scope="col" className={HEAD}>Asset</th>
              <th scope="col" className={`${HEAD} text-right`}><Term id="prices">Price</Term></th>
              <th scope="col" className={`${HEAD} text-right`}><Term id="priceChange">Change, {HISTORY_SPAN}</Term></th>
              <th scope="col" className={HEAD}>Last {HISTORY_SPAN}</th>
              <th scope="col" className={`${HEAD} text-right whitespace-nowrap`}><Term id="yield">Yield {PER}</Term></th>
              <th scope="col" className={`${HEAD} text-right`}><Term id="companyFigures">Company</Term></th>
              <th scope="col" className={`${HEAD} text-right`}>Position</th>
              <th scope="col" className={HEAD}><Term id="drip">DRIP</Term></th>
              {canTrade && <th scope="col" className={HEAD}>Trade</th>}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map((row) => (
              <AssetRow
                key={row.def.id}
                row={row}
                canTrade={canTrade}
                onOpenCompany={onOpenCompany}
              />
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="px-3 py-4 text-sm text-muted">
            {search ? 'Nothing here has that name.' : 'Your firm owns nothing yet.'}
          </p>
        )}
      </div>
      {rows.length > limit && (
        <button
          type="button"
          onClick={() => setLimit(limit + PAGE_SIZE)}
          className="mt-3 rounded border border-line px-3 py-1.5 text-xs hover:bg-raised"
        >
          Show {Math.min(PAGE_SIZE, rows.length - limit)} more
        </button>
      )}
      <p role="alert" className="mt-3 min-h-5 text-sm text-down">{snapshot.error}</p>
      <p className="max-w-prose text-sm text-muted">
        Your traders and your automation rules buy and sell here. DRIP reinvests dividends into
        the same asset instead of paying cash.
      </p>
    </section>
  )
}

interface AssetRowProps {
  row: MarketRow
  /** Only for tests: in a normal game the people of the firm trade. */
  canTrade: boolean
  onOpenCompany: (id: string) => void
}

function AssetRow({ row, canTrade, onOpenCompany }: AssetRowProps) {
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
            {row.company ? (
              <button
                type="button"
                onClick={() => onOpenCompany(def.id)}
                className="text-left text-xs text-muted underline decoration-line underline-offset-4 hover:text-text"
              >
                {def.name}
              </button>
            ) : (
              <div className="text-xs text-muted">{def.name}</div>
            )}
            <div className="text-xs text-muted">{def.sector}</div>
          </div>
        </div>
      </th>
      <td className={`${CELL} text-right font-semibold`}>{formatMoney(row.price)}</td>
      <td className={`${CELL} text-right whitespace-nowrap`}>
        <div className={change.className}>{change.text}</div>
        {row.reasons.slice(0, SHOWN_REASONS).map(({ label, change: part }) => (
          <div key={label} className="text-xs text-muted" {...hint('What moved the price lately')}>
            {label} {formatSigned(part, formatPercent).text}
          </div>
        ))}
      </td>
      <td className={CELL}>
        <Sparkline points={row.history} label={`${def.ticker} price`} />
      </td>
      <td className={`${CELL} text-right`}>{formatShareRate(row.netYield)}</td>
      <td className={`${CELL} text-right whitespace-nowrap`}>
        {row.company && (
          <>
            <div {...hint('Market cap: the price of the whole company')}>{formatMoney(row.company.marketCap)}</div>
            <div className="text-xs text-muted" {...hint('How dear the stock is for what the company earns. Lower is cheaper')}>
              P/E {row.company.priceEarnings?.toFixed(1) ?? 'none'}
            </div>
            <div className="text-xs text-muted" {...hint(`Growth of sales ${PER_LONG}, by the last report`)}>
              Sales {formatGrowth(row.company.growthAnnual).text}
            </div>
          </>
        )}
        {row.fund && (
          <>
            <div>{row.fund.count} stocks</div>
            <div className="text-xs text-muted" {...hint('What most of its money is in')}>
              {row.fund.largest.join(', ')}
            </div>
          </>
        )}
      </td>
      <td className={`${CELL} min-w-36 text-right`}>
        {row.shares > 0 ? (
          <>
            <div>{formatMoney(row.value)}</div>
            <div className="text-xs text-muted">{formatShares(row.shares)} shares</div>
            {row.freeShares < row.shares && (
              <div className="text-xs text-muted">
                {formatShares(row.shares - row.freeShares)} held by traders
              </div>
            )}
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
      {canTrade && (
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
              limit={row.freeShares}
              onTrade={(quantity) => gameStore.dispatch((s) => sellAsset(s, def.id, quantity))}
            />
          </div>
        </td>
      )}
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
