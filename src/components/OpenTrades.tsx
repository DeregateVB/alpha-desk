import type { ContractView, PositionView } from '../engine/selectors'
import { formatDays, formatMoney, formatSigned } from './format'
import { TradeStory } from './TradeStory'

/** Shares that they look after. A click tells why they bought them. */
export function OpenTrades({ positions, contracts = [] }: { positions: readonly PositionView[]; contracts?: readonly ContractView[] }) {
  if (positions.length + contracts.length === 0) return <p className="text-muted">No open trades.</p>
  return (
    <ul className="flex flex-wrap gap-2 tabular-nums">
      {positions.map((position) => {
        const result = formatSigned(position.result, formatMoney)
        return (
          <li key={position.assetId} className="rounded border border-line bg-raised px-2 py-1">
            <details>
              <summary className={position.story ? 'cursor-pointer' : 'list-none'}>
                <span className="font-semibold">{position.ticker}</span> {formatMoney(position.value)}{' '}
                <span className={result.className}>{result.text}</span>
                {position.income >= 1 && <span className="text-muted"> +{formatMoney(position.income)} dividends</span>}
                {position.spillover && <span className="text-muted">, {position.spillover}</span>}
              </summary>
              {position.story && <TradeStory story={position.story} />}
            </details>
          </li>
        )
      })}
      {contracts.map(({ id, kind, ticker, strike, price, value, result: change, daysLeft, story }) => {
        const result = formatSigned(change, formatMoney)
        return (
          <li key={id} className="rounded border border-line bg-raised px-2 py-1">
            <details>
              <summary className="cursor-pointer">
                <span className="font-semibold">{kind === 'call' ? 'Call' : 'Put'} on {ticker}</span> {formatMoney(value)}{' '}
                <span className={result.className}>{result.text}</span>
              </summary>
              <p className="mt-1 text-muted">
                Pays if the price is {kind === 'call' ? 'above' : 'below'} {formatMoney(strike)} in {formatDays(Math.ceil(daysLeft))}. It is {formatMoney(price)} now.
              </p>
              {story && <TradeStory story={story} />}
            </details>
          </li>
        )
      })}
    </ul>
  )
}
