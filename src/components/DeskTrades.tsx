import type { TradeView } from '../engine/selectors'
import { Contributions } from './Contributions'
import { formatAgo, formatMoney, formatShares, formatSigned } from './format'
import { Term } from './Term'
import { TradeStory } from './TradeStory'

/** Columns where there is room for them. Otherwise the reason gets a line of its own. */
const ROW = 'grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-4 px-3 py-2'
const COLUMNS = {
  own: '@2xl:grid-cols-[minmax(8rem,11rem)_minmax(0,1fr)_6.5rem_6.5rem_7rem]',
  all: '@2xl:grid-cols-[11rem_minmax(8rem,11rem)_minmax(0,1fr)_6.5rem_6.5rem_7rem]',
}

interface DeskTradesProps {
  trades: readonly TradeView[]
  /** For the trades of a whole team. */
  showTrader?: boolean
}

/** What traders did lately, and why. */
export function DeskTrades({ trades, showTrader = false }: DeskTradesProps) {
  if (trades.length === 0) return <p className="text-xs text-muted">No trades yet.</p>
  const row = `${ROW} ${showTrader ? COLUMNS.all : COLUMNS.own}`
  return (
    <div className="@container rounded border border-line bg-panel text-xs tabular-nums">
      <div aria-hidden className="text-muted">
        <div className={`${row} hidden @2xl:grid`}>
          {showTrader && <span>Trader</span>}
          <span>Trade</span>
          <span>Why</span>
          <span className="text-right">Amount</span>
          <span className="text-right">Result</span>
          <span className="text-right">When</span>
        </div>
      </div>
      <ul className="divide-y divide-line">
        {trades.map((trade) => (
          <TradeRow key={trade.key} trade={trade} showTrader={showTrader} className={row} />
        ))}
      </ul>
    </div>
  )
}

interface TradeRowProps {
  trade: TradeView
  showTrader: boolean
  className: string
}

function TradeRow({ trade, showTrader, className }: TradeRowProps) {
  const profit = trade.profit === null ? null : formatSigned(trade.profit, formatMoney)
  return (
    <li className={`grid ${className}`}>
      {showTrader && (
        <span className="@max-2xl:col-span-3">
          <span className="@max-2xl:font-semibold">{trade.traderName}</span>
          {trade.traderKind && <span className="text-muted @2xl:block"><span className="@2xl:hidden">, </span>{trade.traderKind}</span>}
        </span>
      )}
      <span>
        {trade.actionType === 'buy' ? 'Bought' : 'Sold'} {trade.option ? <Term id="options">{`a ${trade.option} on`}</Term> : formatShares(trade.shares)}{' '}
        <span className="font-semibold">{trade.ticker}</span>
      </span>
      <div className="min-w-0 text-muted @max-2xl:order-last @max-2xl:col-span-3">
        {trade.story ? (
          <details>
            <summary className="cursor-pointer">{trade.reason}</summary>
            <TradeStory story={trade.story} />
          </details>
        ) : (
          trade.reason
        )}
        {trade.contact > 0 && (
          <span className="block text-amber">From a contact in the industry, {formatMoney(trade.contact)} cheaper</span>
        )}
        {trade.borrowCost >= 1 && <span className="block text-muted">Borrowing the shares cost {formatMoney(trade.borrowCost)}</span>}
        {trade.income >= 1 && <span className="block text-muted">And {formatMoney(trade.income)} of dividends meanwhile</span>}
        {trade.critical > 0 && (
          <span className="block text-amber">Critical trade, {formatMoney(trade.critical)} more</span>
        )}
        <Contributions parts={trade.parts} />
      </div>
      {/* Without a result, the money is what counts on a narrow screen. */}
      <span className={`text-right ${profit ? '@max-2xl:hidden' : ''}`}>{formatMoney(trade.total)}</span>
      <span className={`text-right ${profit ? profit.className : '@max-2xl:hidden'}`}>{profit?.text}</span>
      <span className="text-right whitespace-nowrap text-muted">{formatAgo(trade.daysAgo)}</span>
    </li>
  )
}
