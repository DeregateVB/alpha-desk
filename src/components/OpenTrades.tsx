import type { PositionView } from '../engine/selectors'
import { formatMoney, formatSigned } from './format'
import { TradeStory } from './TradeStory'

/** Shares that they look after. A click tells why they bought them. */
export function OpenTrades({ positions }: { positions: readonly PositionView[] }) {
  if (positions.length === 0) return <p className="text-muted">No open trades.</p>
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
              </summary>
              {position.story && <TradeStory story={position.story} />}
            </details>
          </li>
        )
      })}
    </ul>
  )
}
