import type { Rarity, TraitRarity } from '../types/game'

/** The only place that gives tiers their colour. `flaw` is a tier that only traits have. */
export const RARITY_COLORS: Readonly<Record<Rarity | TraitRarity, string>> = {
  flaw: 'border-line text-down',
  common: 'border-line',
  uncommon: 'border-up/60 text-up/80',
  rare: 'border-up text-up',
  epic: 'border-violet-400 text-violet-400',
  legendary: 'border-amber text-amber',
  mythical: 'border-rose-400 text-rose-400',
}
