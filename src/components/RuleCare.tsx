import { setRuleFixed } from '../engine/actions'
import type { RuleView } from '../engine/selectors'
import { gameStore } from '../engine/store'
import { formatDays, formatPercent, formatUnit } from './format'
import { Term } from './Term'

/** One line on what the systems engineer does with a rule. */
export function RuleCare({ rule: { id, name, care, threshold } }: { rule: RuleView }) {
  if (!care) return null
  const { engineer, checked, waiting, playerNumber, test, tuning } = care
  const show = (value: number) => formatUnit(value, threshold.unit)
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3 text-xs tabular-nums">
      <span>
        <Term id="systemsEngineer">Looked after by</Term> {engineer}
        <span className="text-muted">
          : looks at {formatPercent(checked, 0)} of the orders{waiting > 0 && `, ${waiting} held back now`}
        </span>
      </span>
      {test ? (
        <span className="text-amber">Tries {show(threshold.value)} instead of {show(test.from)}, {formatDays(test.daysLeft)} left</span>
      ) : (
        playerNumber !== null && <span className="text-muted">You had set {show(playerNumber)}</span>
      )}
      {tuning && (
        <label className="ml-auto flex cursor-pointer items-center gap-2 py-1">
          <input
            type="checkbox"
            checked={tuning === 'on'}
            aria-label={`Other numbers may be tried for ${name}`}
            onChange={() => gameStore.dispatch((s) => setRuleFixed(s, id, tuning === 'on'))}
            className="size-4 accent-amber"
          />
          <span className="text-muted"><Term id="ruleTuning">May try other numbers</Term></span>
        </label>
      )}
    </div>
  )
}
