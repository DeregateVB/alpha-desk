import { getAccount, setAccount } from '../../src/engine/accounts'
import { getMainCompany } from '../../src/engine/factory'
import type { GameState } from '../../src/types/game'
import { staysWithin } from '../checks'
import { groupProfit, takeoverReturn } from '../measures'
import { takeOver } from '../players'
import { createTestFactory } from '../setups'
import type { Scenario, Variant } from '../types'

const CASH = 3_000_000_000

function createRichCompany(seed: number, industryId: string): GameState {
  const state = createTestFactory(seed, {
    industryId,
    lines: 20,
    tierId: 'plant',
    managerId: 'manager-raul',
    budget: 0,
  })
  const account = getAccount(state, getMainCompany(state)?.id ?? '')
  return account ? setAccount(state, { ...account, cash: CASH }) : state
}

const createVariant = (industryId: string, isListed: boolean): Variant => ({
  id: `${industryId}-${isListed ? 'listed' : 'small'}`,
  label: `Makes ${industryId}, buys ${isListed ? 'stocks' : 'companies without a stock'}`,
  create: (seed) => createRichCompany(seed, industryId),
  player: takeOver(isListed),
})

const listed = ['electronics', 'cars'].map((id) => createVariant(id, true))
const small = createVariant('cars', false)

export const takeovers: Scenario = {
  id: 'takeovers',
  question: 'What does a rich company get for buying others, on the stock market or not?',
  setup: `The own company starts with $${CASH / 1e9}B and buys every supplier and rival it can pay for. It never changes a CEO.`,
  years: 5,
  games: 8,
  variants: [...listed, small],
  measures: [groupProfit, takeoverReturn],
  checks: listed.map((variant) =>
    staysWithin(variant, takeoverReturn, 0.02, 0.12, `${variant.label}, worth it but no money machine`),
  ),
}
