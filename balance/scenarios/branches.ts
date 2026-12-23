import { INDUSTRIES } from '../../src/data/industries'
import { foundCompany } from '../../src/engine/actions'
import { getBranches } from '../../src/engine/factory'
import type { FactoryView } from '../../src/engine/factoryView'
import { createInitialState } from '../../src/engine/state'
import { beats, staysWithin } from '../checks'
import { factoryCash, factoryLines, factoryProfit, factoryWorth, yearsToListing } from '../measures'
import { fillKeyPosts, growProducts, hireFactoryManager, planKeyTrees, withHabits } from '../players'
import { unwrap } from '../setups'
import type { Scenario, Variant } from '../types'

const computers = INDUSTRIES.find(({ id }) => id === 'computers') ?? INDUSTRIES[0]
const products = getBranches(computers)

const createVariant = (
  id: string,
  label: string,
  firstProduct: string,
  pick: (view: FactoryView) => string | undefined,
): Variant => ({
  id,
  label,
  create: (seed) =>
    unwrap(foundCompany(createInitialState(seed), computers.id, 'Brightline', firstProduct)),
  player: withHabits(growProducts(pick), hireFactoryManager(0.03), fillKeyPosts(0.006), planKeyTrees),
})

const specialists = products.map(({ goodId, name }) =>
  createVariant(goodId, `Only ${name.toLowerCase()}`, goodId, () => goodId),
)

/** Every new site makes something new, as long as there is something. */
const everything = createVariant('everything', 'One of each', products[0].goodId, ({ branches }) =>
  branches.find(({ own, building }) => !own && building === 0)?.product.goodId,
)

/** Every new site makes what buyers wait for most. */
const opportunist = createVariant('opportunist', 'Where buyers are waiting', products[0].goodId, ({ branches }) =>
  [...branches].sort((a, b) => b.shortage - a.shortage)[0]?.product.goodId,
)

const [first] = specialists

export const branches: Scenario = {
  id: 'branches',
  question: 'Is every kind of computer worth making, and is adding another one a real choice?',
  setup: 'A new maker of computers that buys lines while there are customers, with what its new sites make as the only difference.',
  years: 6,
  games: 6,
  variants: [...specialists, everything, opportunist],
  measures: [factoryProfit, factoryCash, factoryLines, factoryWorth, yearsToListing],
  checks: [
    ...specialists.map((variant) =>
      staysWithin(variant, factoryProfit, 0, Infinity, `${variant.label} earns a profit`),
    ),
    ...(first ? [beats(opportunist, first, factoryWorth, 0, 'Looking for buyers pays off')] : []),
  ],
}
