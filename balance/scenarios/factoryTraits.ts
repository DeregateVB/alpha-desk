import { getMainCompany } from '../../src/engine/factory'
import { changeKeyPerson } from '../../src/engine/keyPeople'
import { getPossibleTraits } from '../../src/engine/traits'
import type { GameState, Trait } from '../../src/types/game'
import { factoryProfit, factoryWorth } from '../measures'
import { growFactory } from '../players'
import { withoutEvents } from '../setups'
import { isNumber, mean } from '../statistics'
import type { Check, Scenario, Variant } from '../types'
import { createSituation, SITUATIONS } from './factoryTrees'

/** No single person may lift what a whole factory is worth by more than this. */
const MOST = 0.3

function bear(state: GameState, slot: string, traits: string[]): GameState {
  const main = getMainCompany(state)
  if (!main) return state
  const factory = changeKeyPerson(main.factory, slot, (person) => ({ ...person, traits }))
  return { ...state, companies: { ...state.companies, [main.id]: { ...main.company, factory } } }
}

/** Every situation in which a job is worth having, with each trait that only this job has. */
const groups = SITUATIONS.filter(({ label }) => label !== 'small and alone').map((situation, i) => {
  const { slot, label } = situation
  const createVariant = (id: string, name: string, traits: string[]): Variant => ({
    id: `${i}-${id}`,
    label: `${name}: ${slot}, ${label}`,
    create: (seed) => bear(createSituation(seed, situation), slot, traits),
    player: growFactory,
    world: withoutEvents,
  })
  const none = createVariant('none', 'Nothing special', [])
  const own = getPossibleTraits(slot)
    .filter(({ roles }) => roles?.length === 1)
    .map((trait) => ({ trait, variant: createVariant(trait.id, trait.name, [trait.id]) }))
  return { slot, none, own }
})

const createCheck =
  (trait: Trait): Check =>
  (results) => {
    const worthOf = ({ id }: Variant) => mean(results(id, factoryWorth.id).filter(isNumber))
    const gains = groups.flatMap(({ none, own }) =>
      own.flatMap((entry) => (entry.trait === trait ? worthOf(entry.variant) / worthOf(none) - 1 : [])),
    )
    const best = Math.max(...gains)
    const isSound = trait.rarity === 'flaw' ? best <= 0.01 : best > 0 && best <= MOST
    const list = gains.map((gain) => `${(gain * 100).toFixed(1)}%`).join(' and ')
    return {
      verdict: isSound ? 'ok' : 'problem',
      text: `${trait.name} (${trait.rarity}) changes what the company is worth by ${list}.`,
    }
  }

export const factoryTraits: Scenario = {
  id: 'factory-traits',
  question: 'Does what people in a factory are born with help, without making anyone a must?',
  setup: 'One trait each, no events. The player keeps buying lines.',
  years: 3,
  games: 8,
  variants: groups.flatMap(({ none, own }) => [none, ...own.map(({ variant }) => variant)]),
  measures: [factoryWorth, factoryProfit],
  checks: [...new Set(groups.flatMap(({ own }) => own.map(({ trait }) => trait)))].map(createCheck),
}
