import { MINES } from '../../src/data/mines'
import { getAccount, setAccount } from '../../src/engine/accounts'
import { getMainCompany } from '../../src/engine/factory'
import type { GameState } from '../../src/types/game'
import { staysWithin } from '../checks'
import { materialsLow, materialsResult } from '../measures'
import { ownMine, signContracts } from '../players'
import { createTestFactory } from '../setups'
import type { Player, Scenario, Variant } from '../types'

const CASH = 200_000_000
const YEARS = 8

function create(seed: number): GameState {
  const state = createTestFactory(seed, {
    industryId: 'cars',
    lines: 20,
    tierId: 'plant',
    managerId: 'manager-raul',
    budget: 0,
  })
  const account = getAccount(state, getMainCompany(state)?.id ?? '')
  return account ? setAccount(state, { ...account, cash: CASH }) : state
}

const createVariant = (id: string, label: string, player: Player): Variant => ({ id, label, create, player })

const mines = MINES.map((type) => ({
  type,
  variant: createVariant(type.id, `One of its own: ${type.name}`, ownMine(type.id)),
}))
const contracts = createVariant('contracts', 'Always a contract for everything', signContracts)

export const minesScenario: Scenario = {
  id: 'mines',
  question: 'What do mines of one\'s own and contracts for raw materials bring?',
  setup: `A car maker with 20 lines and $${CASH / 1e6}M opens one mine, or signs a contract with the cheapest supplier whenever it can.`,
  years: YEARS,
  games: 8,
  variants: [...mines.map(({ variant }) => variant), contracts],
  measures: [materialsResult, materialsLow],
  checks: [
    ...mines.map(({ type, variant }) =>
      staysWithin(variant, materialsResult, 0, type.cost * 2, `${type.name}: pays off, but is no money machine`),
    ),
    staysWithin(contracts, materialsResult, -CASH / 5, 0, 'Contracts signed without looking at the price cost a little'),
  ],
}
