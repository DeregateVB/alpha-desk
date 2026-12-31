import { useState } from 'react'
import type { TraitsView } from '../engine/selectors'
import type { StatChange } from '../engine/stats'
import { Deltas } from './Deltas'
import { BonusList } from './BonusList'
import { RARITY_COLORS } from './rarityColors'
import { Term } from './Term'
import { About } from './Box'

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

export function TraitList({ traits, preview }: Pick<TraitsView, 'traits'> & { preview?: (perkId: string) => StatChange[] }) {
  const [looked, setLooked] = useState<string | null>(null)
  return (
    <ul aria-label="Perks" className="flex flex-col gap-2">
      {traits.map((trait) => (
        <li key={trait.id} onPointerEnter={() => setLooked(trait.id)} onClick={() => setLooked(trait.id)} className={`border-l-2 pl-3 ${RARITY_COLORS[trait.rarity]}`}>
          <About name={<><span className="font-semibold">{trait.name}</span>{' '}<span className="text-muted">{trait.rarityName}</span></>}>
            <p>{trait.description} <Term id="perks">About perks</Term></p>
          </About>
          <div className="text-text">
            {trait.isIdle ? 'Does nothing in this job' : <BonusList bonuses={trait.bonuses} />}
          </div>
          {preview && !trait.isIdle && looked === trait.id && (
            <div className="text-text"><Deltas id={trait.id} read={() => preview(trait.id)} words={['without it', 'with it']} /></div>
          )}
        </li>
      ))}
    </ul>
  )
}
