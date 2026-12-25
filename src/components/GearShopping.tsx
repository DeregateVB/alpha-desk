import { useId } from 'react'
import { setGearShopping } from '../engine/actions'
import type { GearShoppingView } from '../engine/selectors'
import { gameStore } from '../engine/store'
import { formatAgo, formatPercent, formatWholeMoney } from './format'
import { Term } from './Term'

const SELECT = 'rounded border border-line bg-raised px-2 py-1.5'

/** Lets the firm buy gear by itself. */
export function GearShopping({ view }: { view: GearShoppingView }) {
  const id = useId()
  const { share, wishId, atMost, buyer, last, budgets, wishes } = view
  const set = (nextShare: number, nextWish: string) =>
    gameStore.dispatch((s) => setGearShopping(s, nextShare > 0 ? { share: nextShare, wishId: nextWish } : null))
  return (
    <section aria-label="Buying by itself" className="mb-4 rounded border border-line bg-panel p-4 text-xs">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <span className="flex items-center gap-2">
          <label htmlFor={`${id}-share`}><Term id="gearShopping">Buy gear by itself</Term></label>
          <select id={`${id}-share`} value={share} onChange={(event) => set(Number(event.target.value), wishId)} className={SELECT}>
            <option value={0}>No</option>
            {budgets.map((budget) => (
              <option key={budget} value={budget}>For up to {formatPercent(budget, 0)} of free cash</option>
            ))}
          </select>
        </span>
        {share > 0 && (
          <span className="flex items-center gap-2">
            <label htmlFor={`${id}-wish`}>First comes</label>
            <select id={`${id}-wish`} value={wishId} onChange={(event) => set(share, event.target.value)} className={SELECT}>
              {wishes.map((wish) => <option key={wish.id} value={wish.id}>{wish.name}</option>)}
            </select>
          </span>
        )}
      </div>
      {share > 0 && (
        <p className="mt-2 text-muted tabular-nums">
          {buyer ? `${buyer} picks` : 'Nobody in charge picks, so an office manager would choose better'}, for at most{' '}
          {formatWholeMoney(atMost)} at once now. You still pick every direction.
          {last && ` Last bought: ${last.name}, level ${last.level}, ${formatAgo(last.daysAgo)}.`}
        </p>
      )}
    </section>
  )
}
