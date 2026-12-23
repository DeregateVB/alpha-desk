import type { BonusView } from '../engine/selectors'
import { formatBonus } from './format'
import { hint } from './hints'

export const DORMANT_HINT = 'Takes effect once this system is in the game'

/** Bonuses in one line of text. Those without an effect yet are marked. */
export function BonusList({ bonuses }: { bonuses: readonly BonusView[] }) {
  if (bonuses.length === 0) return <p className="text-xs text-muted">No bonuses</p>
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums">
      {bonuses.map((bonus) => (
        <li
          key={bonus.label}
          className={bonus.dormant ? 'text-muted' : ''}
          {...hint(bonus.dormant ? DORMANT_HINT : undefined)}
        >
          {bonus.label} {formatBonus(bonus)}
          {bonus.dormant && ' (later)'}
        </li>
      ))}
    </ul>
  )
}
