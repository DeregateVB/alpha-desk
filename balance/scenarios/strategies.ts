import { STARTING_CASH } from '../../src/data/config'
import { foundCompany } from '../../src/engine/actions'
import { beats } from '../checks'
import { daysInDebt, factoryProfit, fundFees, stakesBought, teamSize, worstFall, worth } from '../measures'
import {
  buyAndHold,
  buyGear,
  buyOwnStock,
  fillKeyPosts,
  growFactory,
  hireFactoryManager,
  hirePeople,
  investInFinds,
  listCompany,
  openHedgeFund,
  ownLogistics,
  planSkills,
  saveForOffice,
  staffFund,
  withHabits,
} from '../players'
import { createGame, unwrap } from '../setups'
import type { Player, Scenario, Variant } from '../types'

const HOLD_YEARS = 4

const runTeam = withHabits(planSkills, hirePeople(0.25), saveForOffice(0.1), buyGear(0.1))
const runFund = withHabits(openHedgeFund, staffFund(1 / 3))
const runCompany = withHabits(
  growFactory,
  hireFactoryManager(0.03),
  fillKeyPosts(0.006),
  listCompany(0.25),
  ownLogistics,
)

/** The same strategies from a different start, since what is best may change with the money. */
function createScenario(id: string, name: string, cash: number, years: number): Scenario {
  const createVariant = (variantId: string, label: string, player: Player): Variant => ({
    id: variantId,
    label,
    create: (seed) => createGame(seed, cash),
    player,
  })
  const withCompany = (variant: Variant): Variant => ({
    ...variant,
    create: (seed) => unwrap(foundCompany(variant.create(seed), 'car-parts', 'Brightline')),
  })

  const index = createVariant('index', 'Index fund', buyAndHold('adx'))
  const team = createVariant('team', 'Traders and analysts', runTeam)
  const fund = createVariant('fund', 'Team and hedge fund', withHabits(runTeam, runFund))
  const gems = createVariant(
    'gems',
    'Team and hidden gems',
    withHabits(runTeam, investInFinds(HOLD_YEARS)),
  )
  const own = withCompany(
    createVariant('own', 'Own company, all cash in its stock', withHabits(runCompany, buyOwnStock)),
  )
  const all = withCompany(
    createVariant(
      'all',
      'Everything at once',
      withHabits(runTeam, runFund, investInFinds(HOLD_YEARS), runCompany),
    ),
  )

  return {
    id,
    question: `Does one strategy beat all others for a ${name}?`,
    setup: `A firm with $${cash.toLocaleString('en-US')} and nobody in it, played by simple stand-ins for a player.`,
    years,
    games: 8,
    variants: [index, team, fund, gems, own, all],
    measures: [worth, worstFall, daysInDebt, teamSize, fundFees, stakesBought, factoryProfit],
    checks: [
      beats(team, index, worth, 0, 'A team beats the index fund'),
      beats(fund, team, worth, 0, 'Opening a hedge fund pays off'),
      ...[index, team, fund, gems, own].map((single) =>
        beats(all, single, worth, 0, `Using everything beats "${single.label}"`),
      ),
    ],
  }
}

export const strategies = createScenario('strategies', 'new firm', STARTING_CASH, 10)
export const richStrategies = createScenario('strategies-rich', 'rich firm', 1_000_000, 6)
