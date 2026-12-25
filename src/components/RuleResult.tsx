import { updateAutomationRule } from '../engine/actions'
import type { RuleChangeView, RuleResultView, RuleView } from '../engine/selectors'
import { gameStore } from '../engine/store'
import { formatMoney, formatPercent, formatSigned, formatUnit } from './format'
import { hint } from './hints'
import { Term } from './Term'

/** What a rule brought or cost, and how earlier settings did. */
export function RuleResult({ rule }: { rule: RuleView }) {
  if (!rule.result && rule.earlier.length === 0) return null
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3 text-xs tabular-nums">
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <span className="text-muted"><Term id="ruleResult">With these settings</Term></span>
        {rule.result ? <Result result={rule.result} /> : <span className="text-muted">No orders yet</span>}
      </div>
      {rule.earlier.length > 0 && (
        <details>
          <summary className="cursor-pointer text-muted hover:text-text">
            Settings you tried before ({rule.earlier.length})
          </summary>
          <ul className="mt-2 flex flex-col divide-y divide-line">
            {rule.earlier.map(({ id, changes, settings, canUse, ...result }) => (
              <li key={id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1.5">
                <span>{changes.map(formatChange).join(', ')}</span>
                <Result result={result} />
                {canUse && (
                  <button
                    type="button"
                    aria-label={`Use again: ${changes.map(formatChange).join(', ')}`}
                    onClick={() =>
                      gameStore.dispatch((s) => {
                        const { triggerType: _same, ...rest } = settings
                        return updateAutomationRule(s, rule.id, rest)
                      })
                    }
                    className="ml-auto rounded border border-line px-3 py-1 hover:bg-raised"
                  >
                    Use again
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

const formatChange = (change: RuleChangeView): string =>
  `${change.label}: ${'text' in change ? change.text : formatUnit(change.value, change.unit)}`

function Result({ result: { orders, good, open, result, share, isSure } }: { result: RuleResultView }) {
  if (orders === 0) return <span className="text-muted">{open} too new to judge</span>
  const money = formatSigned(result, formatMoney)
  const part = formatSigned(share, (value) => formatPercent(value, 1))
  return (
    <>
      <span className={money.className}>{money.text}</span>
      <span className={part.className}>{part.text} of what it traded</span>
      <span className="text-muted">
        {good} of {orders} orders helped{open > 0 && `, ${open} too new to judge`}
      </span>
      {!isSure && (
        <span className="text-muted" {...hint('Too few orders, or too mixed. Wait for more before you trust it.')}>
          could be luck
        </span>
      )}
    </>
  )
}
