import type { TradeView } from '../engine/selectors'
import { Contributions } from './Contributions'
import { formatAgo, formatMoney, formatShares, formatSigned } from './format'
import { Term } from './Term'
import { TradeStory } from './TradeStory'

const HEAD = 'px-3 py-2 font-normal'
const CELL = 'px-3 py-2'

/** What the traders did lately, and why. */
export function DeskTrades({ trades }: { trades: readonly TradeView[] }) {
  if (trades.length === 0) return null
  return (
    <section aria-labelledby="trades-heading">
      <h2 id="trades-heading" className="mb-2 text-sm font-semibold"><Term id="desk">Latest trades of your team</Term></h2>
      <div className="max-h-80 overflow-auto rounded border border-line bg-panel">
        <table className="w-full min-w-[640px] text-xs tabular-nums">
          <thead className="sticky top-0 bg-panel text-left text-muted">
            <tr>
              <th scope="col" className={HEAD}>Trader</th>
              <th scope="col" className={HEAD}>Trade</th>
              <th scope="col" className={HEAD}><Term id="thoughts">Why</Term></th>
              <th scope="col" className={`${HEAD} text-right`}>Amount</th>
              <th scope="col" className={`${HEAD} text-right`}>Result</th>
              <th scope="col" className={`${HEAD} text-right`}>When</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((trade) => (
              <TradeRow key={trade.key} trade={trade} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function TradeRow({ trade }: { trade: TradeView }) {
  const profit = trade.profit === null ? null : formatSigned(trade.profit, formatMoney)
  return (
    <tr className="border-t border-line align-top">
      <td className={CELL}>{trade.traderName}</td>
      <td className={CELL}>
        {trade.actionType === 'buy' ? 'Bought' : 'Sold'} {formatShares(trade.shares)}{' '}
        <span className="font-semibold">{trade.ticker}</span>
      </td>
      <td className={`${CELL} text-muted`}>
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
        {trade.critical > 0 && (
          <span className="block text-amber">Critical trade, {formatMoney(trade.critical)} more</span>
        )}
        <Contributions parts={trade.parts} />
      </td>
      <td className={`${CELL} text-right`}>{formatMoney(trade.total)}</td>
      <td className={`${CELL} text-right ${profit?.className ?? ''}`}>{profit?.text}</td>
      <td className={`${CELL} text-right whitespace-nowrap`}>{formatAgo(trade.daysAgo)}</td>
    </tr>
  )
}
