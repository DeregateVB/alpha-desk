import { setReinvesting, setReserve } from '../engine/actions'
import type { ReserveView } from '../engine/selectors'
import { gameStore } from '../engine/store'
import type { CashReserve as Reserve } from '../types/game'
import { formatMoney } from './format'
import { NumberField } from './NumberField'
import { Term } from './Term'
import { Why } from './Box'

const UNITS: readonly { unit: Reserve['unit']; label: string }[] = [
  { unit: 'percent', label: '% of cash and trades' },
  { unit: 'money', label: 'dollars' },
]

/** Cash that traders and rules leave alone. */
export function CashReserve({ view }: { view: ReserveView }) {
  const { accountId, field, target, kept, investable } = view
  const change = (reserve: Reserve) => gameStore.dispatch((s) => setReserve(s, accountId, reserve))
  return (
    <div className="rounded border border-line bg-panel p-4 text-sm">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <NumberField field={field} onCommit={(size) => change({ unit: view.unit, size })} />
        <select
          aria-label="Unit of the cash reserve"
          value={view.unit}
          onChange={(event) =>
            // The same amount of money in the other unit.
            change(view.inUnit[event.target.value as Reserve['unit']])
          }
          className="h-8 rounded border border-line bg-raised px-2 text-xs"
        >
          {UNITS.map(({ unit, label }) => (
            <option key={unit} value={unit}>{label}</option>
          ))}
        </select>
        <p className="text-xs leading-8 tabular-nums">
          {formatMoney(kept)} of {formatMoney(target)} kept, {formatMoney(investable)} <Term id="reserve">free to invest</Term>
        </p>
      </div>
      <div className="mt-2 max-w-prose">
        <Why>
          <p>
            Traders and rules never buy with the reserve. It is there for upgrades, new people and
            wages. Income and sales fill it up again, and nothing is sold early for it.
          </p>
        </Why>
      </div>
      <label className="mt-3 flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={view.reinvests}
          onChange={(event) => gameStore.dispatch((s) => setReinvesting(s, accountId, event.target.checked))}
        />
        <Term id="drip">Put dividends back into the same shares</Term>
      </label>
    </div>
  )
}
