import { getMainCompany } from '../src/engine/factory'
import { changeKeyPerson } from '../src/engine/keyPeople'
import type { GameState, KeyPerson } from '../src/types/game'
import { factoryProfit, factoryWorth } from './measures'
import { growFactory } from './players'
import { createSituation, SITUATIONS } from './scenarios/factoryTrees'
import { withoutEvents } from './setups'
import { isNumber, mean } from './statistics'
import type { Check, Scenario, Variant } from './types'

interface Entry {
  id: string
  name: string
  rarity: string
}

interface Options<T extends Entry> {
  /** What the person with this job is tried with, one at a time. */
  getEntries: (slot: string) => readonly T[]
  /** The person with this entry, or with nothing. */
  give: (person: KeyPerson, entry?: T) => KeyPerson
  /** Whether what the entry adds to the worth of the company, in each situation, is good balance. */
  isSound: (entry: T, gains: readonly number[]) => boolean
}

function change(state: GameState, slot: string, by: (person: KeyPerson) => KeyPerson): GameState {
  const main = getMainCompany(state)
  if (!main) return state
  const factory = changeKeyPerson(main.factory, slot, by)
  return { ...state, companies: { ...state.companies, [main.id]: { ...main.company, factory } } }
}

/** Tries what one person in a factory can have in every situation in which the job is worth having. */
export function compareInFactory<T extends Entry>({
  getEntries,
  give,
  isSound,
}: Options<T>): Pick<Scenario, 'years' | 'games' | 'variants' | 'measures' | 'checks'> {
  const groups = SITUATIONS.map((situation, i) => {
    const { slot, label } = situation
    const createVariant = (entry?: T): Variant => ({
      id: `${i}-${entry?.id ?? 'none'}`,
      label: `${entry?.name ?? 'Nothing special'}: ${slot}, ${label}`,
      create: (seed) => change(createSituation(seed, situation), slot, (person) => give(person, entry)),
      player: growFactory,
      world: withoutEvents,
    })
    const own = getEntries(slot).map((entry) => ({ entry, variant: createVariant(entry) }))
    return { none: createVariant(), own }
  })

  const createCheck =
    (entry: T): Check =>
    (results) => {
      const worthOf = ({ id }: Variant) => mean(results(id, factoryWorth.id).filter(isNumber))
      const gains = groups.flatMap(({ none, own }) =>
        own.flatMap((other) => (other.entry === entry ? worthOf(other.variant) / worthOf(none) - 1 : [])),
      )
      const list = gains.map((gain) => `${(gain * 100).toFixed(1)}%`).join(' and ')
      return {
        verdict: isSound(entry, gains) ? 'ok' : 'problem',
        text: `${entry.name} (${entry.rarity}) changes what the company is worth by ${list}.`,
      }
    }

  return {
    years: 3,
    games: 8,
    variants: groups.flatMap(({ none, own }) => [none, ...own.map(({ variant }) => variant)]),
    measures: [factoryWorth, factoryProfit],
    checks: [...new Set(groups.flatMap(({ own }) => own.map(({ entry }) => entry)))].map(createCheck),
  }
}
