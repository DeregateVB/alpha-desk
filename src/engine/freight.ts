import {
  DAYS_PER_YEAR,
  FREIGHT_BOOKING_STEPS,
  FREIGHT_PRICE_MEMORY_DAYS,
  FREIGHT_RISK,
  SPOT_FREIGHT_PRICE,
  TICKS_PER_DAY,
  TRUCK_COST_ANNUAL,
} from '../data/config'
import { FREIGHT_OFFERS } from '../data/freight'
import { TRANSPORT_ID } from '../data/goods'
import { FREIGHT_NEED } from '../data/skillCurves'
import type { CompanyState, FactoryState, FreightContract, GameState } from '../types/game'
import type { CompanyEffects } from './companyEffects'
import { readCurve, type Option } from './decision'
import { getDutySkill } from './factory'
import { getGoodPrice, getRecipe } from './goods'
import { getFactoryModifiers } from './keyPeople'

/**
 * How a factory gets its goods to the customers. A partner has as many trucks as
 * anyone wants, by contract or on the day. Trucks are only a number, and the officer
 * for logistics books them.
 *
 * Trucks of its own, or a logistics firm that the company owns, would be another way
 * to cover the same need: count them in `getFreight` before the trucks of the day.
 */
export interface Freight {
  /** Trucks that the goods fill if everything is planned as usual. */
  normal: number
  /** Trucks it takes with the officer that the company has. */
  needed: number
  booked: number
  /** What contracts do not cover. The partner sends more trucks on the day, for more money. */
  spot: number
  /** Per year, for the booked trucks, whether they are full or not. */
  contractsAnnual: number
}

export const countBooked = (contracts: readonly FreightContract[]): number =>
  contracts.reduce((sum, { trucks }) => sum + trucks, 0)

/** `output` is the share of all orders that is filled. */
export function getFreight(company: CompanyState, factory: FactoryState, output: number): Freight {
  let share = 0
  for (const line of company.lines) {
    for (const { goodId, share: part } of getRecipe(line.goodId)) {
      if (goodId === TRANSPORT_ID) share += line.share * part
    }
  }
  const costsAnnual = company.revenueAnnual * Math.max(0, 1 - company.netMargin)
  const normal = (costsAnnual * share * output) / TRUCK_COST_ANNUAL
  const skill = getDutySkill(factory, 'logistics')
  const needed =
    normal *
    (skill === null ? 1 : readCurve(FREIGHT_NEED, skill)) *
    getFactoryModifiers(factory).freightNeedMult
  const booked = countBooked(factory.freight)
  return {
    normal,
    needed,
    booked,
    spot: Math.max(0, needed - booked),
    contractsAnnual:
      TRUCK_COST_ANNUAL * factory.freight.reduce((sum, { trucks, rate }) => sum + trucks * rate, 0),
  }
}

/** The effect source of logistics. See `companyEffects.ts`. */
export function getFreightEffects(company: CompanyState, output: number): Partial<CompanyEffects> {
  const { factory } = company
  if (!factory) return {}
  const { normal, spot, contractsAnnual } = getFreight(company, factory, output)
  return {
    overheadAnnual: contractsAnnual,
    // Only trucks of the day follow the price of transport.
    ...(normal > 0 && {
      inputUse: { [TRANSPORT_ID]: (output * spot * SPOT_FREIGHT_PRICE) / normal },
    }),
  }
}

/** The same factory while no contract is over. */
export function endFreightContracts(factory: FactoryState, tick: number): FactoryState {
  const freight = factory.freight.filter(({ endTick }) => endTick > tick)
  return freight.length === factory.freight.length ? factory : { ...factory, freight }
}

/** An unusual price lasts for a while. This is what to expect on average over some days. */
const getExpectedPrice = (price: number, days: number): number => {
  const memory = FREIGHT_PRICE_MEMORY_DAYS / days
  return 1 + (price - 1) * memory * (1 - Math.exp(-1 / memory))
}

const LONGEST_OFFER = Math.max(...FREIGHT_OFFERS.map(({ days }) => days))

/** Contracts that could be signed now, worth what they save compared with trucks of the day. */
export function getFreightOptions(
  state: GameState,
  company: CompanyState,
  output: number,
): Option<FactoryState>[] {
  const { factory } = company
  if (!factory) return []
  const { needed, spot } = getFreight(company, factory, output)
  if (needed <= 0) return []
  const priceNow = getGoodPrice(state, TRANSPORT_ID)
  const sizes = new Set(FREIGHT_BOOKING_STEPS.map((step) => Math.max(1, Math.round(needed * step))))
  return FREIGHT_OFFERS.flatMap(({ days, price }) =>
    [...sizes].map((trucks) => {
      const contract = { trucks, rate: price * priceNow, endTick: state.tick + days * TICKS_PER_DAY }
      const useful = Math.min(trucks, spot)
      const years = days / DAYS_PER_YEAR
      const saved =
        years * (useful * SPOT_FREIGHT_PRICE * getExpectedPrice(priceNow, days) - trucks * contract.rate)
      // A short contract can be followed by another one, most likely at a normal price.
      const later = ((LONGEST_OFFER - days) / DAYS_PER_YEAR) * useful * (SPOT_FREIGHT_PRICE - price)
      return {
        choice: { ...factory, freight: [...factory.freight, contract] },
        value: TRUCK_COST_ANNUAL * (saved + later),
        scale: TRUCK_COST_ANNUAL * trucks * years * FREIGHT_RISK,
        // A large discount for a long time sounds good, whoever needs the trucks.
        temptation: TRUCK_COST_ANNUAL * trucks * years * (1 - price),
      }
    }),
  )
}
