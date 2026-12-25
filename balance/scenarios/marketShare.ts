import { FUND_ID } from '../../src/engine/accounts'
import { openFund } from '../../src/engine/actions'
import { getFloat, getHeldShare } from '../../src/engine/supply'
import { getMarket } from '../../src/engine/listings'
import type { GameState } from '../../src/types/game'
import { staysWithin } from '../checks'
import { gainPerYear } from '../measures'
import { createGame, createTestPerson, unwrap, withStaff } from '../setups'
import type { Measure, Scenario, Variant } from '../types'

const SKILL = 85
const LEVEL = 99

/** Of everything that can be bought on the stock market, what the game's own accounts hold. */
const getOwnedShare = (state: GameState): number => {
  let [owned, all] = [0, 0]
  for (const def of getMarket(state).stocks) {
    const worth = getFloat(def) * (state.assets[def.id]?.price ?? 0)
    all += worth
    owned += worth * getHeldShare(state, def)
  }
  return all > 0 ? owned / all : 0
}
const getLargestShare = (state: GameState): number =>
  Math.max(0, ...getMarket(state).stocks.map((def) => getHeldShare(state, def)))

/** The most on any day, because nobody should ever get that far. */
const most = (id: string, label: string, read: (state: GameState) => number, digits: number): Measure => ({
  id,
  label,
  format: (value) => `${(value * 100).toFixed(digits)}%`,
  start: () => {
    let top = 0
    return { watch: (state) => void (top = Math.max(top, read(state))), read: () => top }
  },
})
const ofMarket = most('market', 'Most of the stock market that they owned', getOwnedShare, 4)
const ofStock = most('stock', 'Most of a single stock', getLargestShare, 1)

interface Firm {
  id: string
  label: string
  tierId: string
  traders: number
  analysts: number
  cash: number
  /** Half of the team works for investors. */
  hasFund?: boolean
  /** They may invest more than they handle well. */
  stretch?: boolean
}

const FIRMS: readonly Firm[] = [
  { id: 'floor', label: 'Trading floor, $1B', tierId: 'institutional-trading-floor', traders: 9, analysts: 3, cash: 1e9 },
  { id: 'tower', label: 'Finance Tower, $10B', tierId: 'finance-tower', traders: 15, analysts: 5, cash: 1e10 },
  { id: 'headquarters', label: 'Headquarters, $1T, half of them for the fund', tierId: 'global-headquarters', traders: 28, analysts: 8, cash: 1e12, hasFund: true },
  { id: 'stretch', label: 'Headquarters, $1T, and everybody may invest too much', tierId: 'global-headquarters', traders: 28, analysts: 8, cash: 1e12, stretch: true },
]

function create(seed: number, { tierId, traders, analysts, cash, hasFund, stretch }: Firm): GameState {
  const make = (role: 'trader' | 'analyst', amount: number) =>
    Array.from({ length: amount }, (_, i) => ({
      ...createTestPerson(role, SKILL),
      id: `${role}-${i}`,
      name: `${role} ${i}`,
      level: LEVEL,
      mandate: { budgetShare: 1 / traders, ...(stretch && { stretch }) },
    }))
  const start = withStaff(createGame(seed, cash), ...make('trader', traders), ...make('analyst', analysts))
  const housed = { ...start, office: { ...start.office, tierId } }
  if (!hasFund) return housed
  const opened = unwrap(openFund(housed, 'Test Fund'))
  return { ...opened, staff: opened.staff.map((member, i) => (i % 2 === 0 ? { ...member, accountId: FUND_ID } : member)) }
}

const variants: readonly Variant[] = FIRMS.map((firm) => ({ id: firm.id, label: firm.label, create: (seed) => create(seed, firm) }))

export const marketShare: Scenario = {
  id: 'market-share',
  question: 'Can the firm get rich enough to buy the whole stock market?',
  setup: `Only masters of level ${LEVEL} and skill ${SKILL}, who work without a wage, in the largest buildings. More money than any player should have there.`,
  years: 2,
  games: 4,
  variants,
  measures: [ofMarket, ofStock, gainPerYear],
  checks: variants.flatMap((variant) => [
    staysWithin(variant, ofMarket, 0, 0.05, `${variant.label}: share of the market`),
    staysWithin(variant, ofStock, 0, 0.35, `${variant.label}: share of a single stock`),
  ]),
}
