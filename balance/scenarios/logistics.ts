import { DAYS_PER_YEAR, TICKS_PER_DAY } from '../../src/data/config'
import { CEO_GRADES } from '../../src/data/management'
import { getAccount, setAccount } from '../../src/engine/accounts'
import { foundLogisticsFirm, setFleetLimit } from '../../src/engine/actions'
import { hireCeo } from '../grades'
import { getMainCompany } from '../../src/engine/factory'
import { getSubsidiaries } from '../../src/engine/subsidiaries'
import type { GameState } from '../../src/types/game'
import { beats } from '../checks'
import { factoryProfit, shippingResult } from '../measures'
import { createTestFactory, unwrap, withoutEvents, type TestFactory } from '../setups'
import type { Player, Scenario, Variant } from '../types'

const CASH = 20_000_000
/** By then the officer has bought all trucks. */
const FOUNDED_AFTER = (DAYS_PER_YEAR / 4) * TICKS_PER_DAY
const SMALL: TestFactory = {
  industryId: 'food',
  lines: 5,
  tierId: 'plant',
  managerId: 'manager-raul',
  budget: 0,
}
const LARGE: TestFactory = { ...SMALL, lines: 120 }

/** `limit` is the share of its shipping that the company may do with own trucks. */
function create(seed: number, factory: TestFactory, limit: number): GameState {
  const state = createTestFactory(seed, factory)
  const account = getAccount(state, getMainCompany(state)?.id ?? '')
  const rich = account ? setAccount(state, { ...account, cash: CASH }) : state
  return unwrap(setFleetLimit(rich, limit))
}

/** Whatever the officer thinks of it. */
function giveTrucks(state: GameState, trucks: number): GameState {
  const main = getMainCompany(state)
  if (!main) return state
  const factory = { ...main.factory, fleet: { trucks, limit: 1 } }
  return { ...state, companies: { ...state.companies, [main.id]: { ...main.company, factory } } }
}

/** Founds the firm with all trucks, with this CEO or whoever it starts with. */
const ownFirm =
  (ceoId?: string): Player =>
  (state) => {
    if (state.tick < FOUNDED_AFTER || getSubsidiaries(state).length > 0) return state
    const founded = foundLogisticsFirm(state)
    if (!founded.ok) return state
    const [firm] = getSubsidiaries(founded.state)
    return firm && ceoId ? unwrap(hireCeo(founded.state, firm.id, ceoId)) : founded.state
  }

const createVariant = (
  id: string,
  label: string,
  factory: TestFactory,
  limit: number,
  player?: Player,
): Variant => ({
  id,
  label,
  create: (seed) => create(seed, factory, limit),
  ...(player && { player }),
  world: withoutEvents,
})

const bySkill = [...CEO_GRADES].sort((a, b) => a.skill - b.skill)

const smallPartner = createVariant('small-partner', 'Small: partner only', SMALL, 0)
const smallAllowed = createVariant('small-allowed', 'Small: own trucks allowed', SMALL, 1)
const smallTrucks: Variant = {
  ...createVariant('small-trucks', 'Small: own trucks from the first day', SMALL, 1),
  create: (seed) => giveTrucks(create(seed, SMALL, 1), 5),
}
const partner = createVariant('partner', 'Large: partner only', LARGE, 0)
const half = createVariant('half', 'Large: up to 50% own trucks', LARGE, 0.5)
const trucks = createVariant('trucks', 'Large: up to 100% own trucks', LARGE, 1)
const badFirm = createVariant('firm-worst', 'Large: own firm, worst CEO', LARGE, 1, ownFirm(bySkill[0]?.id))
const usualFirm = createVariant('firm-usual', 'Large: own firm, its first CEO', LARGE, 1, ownFirm())
const goodFirm = createVariant('firm-best', 'Large: own firm, best CEO', LARGE, 1, ownFirm(bySkill.at(-1)?.id))

export const logistics: Scenario = {
  id: 'logistics',
  question: 'When are own trucks and an own logistics firm worth it?',
  setup: `Food companies with 5 or 120 lines and $${CASH / 1e6}M, no events. The firm is founded after a quarter.`,
  years: 8,
  games: 6,
  variants: [smallPartner, smallAllowed, smallTrucks, partner, half, trucks, badFirm, usualFirm, goodFirm],
  measures: [shippingResult, factoryProfit],
  checks: [
    beats(smallPartner, smallTrucks, shippingResult, 0, 'A few trucks are not worth a yard'),
    beats(trucks, partner, shippingResult, 0, 'Own trucks pay off in a large company'),
    beats(goodFirm, trucks, shippingResult, 0, 'A firm with the best CEO beats own trucks'),
    beats(trucks, badFirm, shippingResult, 0, 'A firm with the worst CEO is worse than own trucks'),
    beats(goodFirm, usualFirm, shippingResult, 0, 'The CEO makes the difference'),
  ],
}
