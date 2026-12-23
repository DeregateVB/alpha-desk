import type { TraitsView } from '../engine/selectors'
import type { TraitRarity } from '../types/game'
import { BonusList } from './BonusList'
import { Term } from './Term'

const COLORS: Readonly<Record<TraitRarity, string>> = {
  flaw: 'border-line text-down',
  common: 'border-line',
  rare: 'border-up text-up',
  legendary: 'border-amber text-amber',
}

/** The perks that a person was born with, as far as the player knows them. */
export function Traits({ traits: { traits, known, opinion } }: { traits: TraitsView }) {
  if (traits.length === 0 && known >= 1) return null
  return (
    <div className="mt-3 flex flex-col gap-2 text-xs">
      {traits.length > 0 && <TraitList traits={traits} />}
      {known < 1 && (
        <p className="text-muted">
          <Term id="hiddenSides">You know them</Term> {Math.floor(known * 100)}%. {opinion ?? 'There may be more than they say.'}
        </p>
      )}
    </div>
  )
}

function TraitList({ traits }: Pick<TraitsView, 'traits'>) {
  return (
    <ul aria-label="Perks" className="flex flex-col gap-2">
      {traits.map((trait) => (
        <li key={trait.id} className={`border-l-2 pl-3 ${COLORS[trait.rarity]}`}>
          <span className="font-semibold">{trait.name}</span>{' '}
          <span className="text-muted"><Term id="perks">{trait.rarityName}</Term>. {trait.description}</span>
          <div className="text-text">
            {trait.isIdle ? 'Does nothing in this job' : <BonusList bonuses={trait.bonuses} />}
          </div>
        </li>
      ))}
    </ul>
  )
}
