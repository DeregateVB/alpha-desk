import { WISHES } from '../../src/data/wishes'
import { hireKeyPerson, setLeaderWish } from '../../src/engine/actions'
import { getKeyCandidates } from '../../src/engine/candidates'
import { getMainCompany } from '../../src/engine/factory'
import { getLeaderSlot, LED_REGIONS } from '../../src/engine/regions'
import type { GameState } from '../../src/types/game'
import { beats } from '../checks'
import { factoryLines, factoryProfit, factoryWorth } from '../measures'
import { planKeyTrees } from '../players'
import { createTestFactory, unwrap, withoutEvents } from '../setups'
import type { Scenario, Variant } from '../types'

const [region] = LED_REGIONS

/** The main plant at home is full, and the one in the region has a lot of room. */
function create(seed: number, demand: number, wishId: string | null): GameState {
  let state = createTestFactory(seed, { industryId: 'car-parts', lines: 60, tierId: 'hall', managerId: 'manager-raul', budget: 0 })
  const main = getMainCompany(state)
  const [first] = main?.factory.sites ?? []
  if (!main || !first || !region) return state
  const sites = [
    { ...first, lines: 40 },
    { ...first, id: 2, tierId: 'plant', lines: 20, regionId: region.id, team: { manager: null, keyPeople: {} } },
  ]
  const company = {
    ...main.company,
    demandAnnual: main.company.demandAnnual * demand,
    factory: { ...main.factory, sites },
  }
  state = { ...state, companies: { ...state.companies, [main.id]: company } }
  const slot = getLeaderSlot(region)
  // Someone who neither loves nor hates to build, so that the wish makes the difference.
  const person = getKeyCandidates(state, slot)[3]
  if (!person) return state
  return unwrap(setLeaderWish(unwrap(hireKeyPerson(state, slot, person.id)), region.id, wishId))
}

const createVariants = (label: string, demand: number) =>
  Object.fromEntries(
    [{ id: 'free', name: 'free hand', wishId: null }, ...WISHES.map(({ id, name }) => ({ id, name, wishId: id }))].map(
      ({ id, name, wishId }): [string, Variant] => [
        id,
        {
          id: `${label}-${id}`.toLowerCase(),
          label: `${label}, ${name.toLowerCase()}`,
          create: (seed) => create(seed, demand, wishId),
          player: planKeyTrees,
          world: withoutEvents,
        },
      ],
    ),
  )

const growing = createVariants('Growing', 2)
const steady = createVariants('Steady', 0.8)
const pick = (variants: Record<string, Variant>, id: string): Variant => {
  const variant = variants[id]
  if (!variant) throw new Error(`No variant ${id}`)
  return variant
}

export const leaderWishes: Scenario = {
  id: 'leader-wishes',
  question: 'Do the wishes of the player change what a leader does, without any of them being best everywhere?',
  setup: `Car parts, a full main plant and one with a lot of room in the ${region?.name ?? 'region'}. The leader buys lines with a quarter of the cash. No events.`,
  years: 3,
  games: 24,
  variants: [...Object.values(growing), ...Object.values(steady)],
  measures: [factoryWorth, factoryProfit, factoryLines],
  checks: [
    beats(pick(growing, 'grow'), pick(growing, 'save-money'), factoryLines, 0, 'Leaders who were asked to grow buy more lines'),
    beats(pick(growing, 'save-money'), pick(growing, 'grow'), factoryWorth, -12_500_000, 'Neither of the two is a mistake'),
    beats(pick(steady, 'grow'), pick(steady, 'save-money'), factoryWorth, -6_500_000, 'Nor without many new customers'),
  ],
}
