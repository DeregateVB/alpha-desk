import {
  DAYS_PER_YEAR,
  FLEET_APPEAL,
  FLEET_HORIZON_YEARS,
  FLEET_ORDER_STEPS,
  FREIGHT_BOOKING_STEPS,
  FREIGHT_PRICE_MEMORY_DAYS,
  FREIGHT_RISK,
  SPOT_FREIGHT_PRICE,
  TICKS_PER_DAY,
  TRUCK_COST_ANNUAL,
  TRUCK_DRIVER,
  TRUCK_FUEL,
  TRUCK_LIFE_YEARS,
  TRUCK_PRICE,
  TRUCK_YARD_ANNUAL,
} from '../data/config'
import { FREIGHT_OFFERS } from '../data/freight'
import { TRANSPORT_ID } from '../data/goods'
import { FREIGHT_NEED } from '../data/skillCurves'
import type { CompanyState, FactoryState, FreightContract, GameState } from '../types/game'
import type { CompanyEffects } from './companyEffects'
import { readCurve, type Option } from './decision'
import { getGoodPrice, getRecipe } from './goods'
import { getFactoryModifiers } from './keyPeople'
import { getDutySkill } from './plants'
import { onlyOn } from './switches'
import { isTaskOn } from './staffTasks'

/**
 * How a factory gets its goods to the customers. A partner has as many trucks as
 * anyone wants, by contract or on the day. Trucks are only a number, and the officer
 * for logistics books them.
 *
 * Trucks of its own cover the need first. The owner says how many are allowed, and the
 * officer buys them. A logistics firm that the company owns is a normal subsidiary, see
 * `logisticsFirm.ts`.
 */
export interface Freight {
  /** Trucks that the goods fill if everything is planned as usual. */
  normal: number
  /** Trucks it takes with the officer that the company has. */
  needed: number
  /** Own trucks, whether they are needed or not. */
  own: number
  booked: number
  /** What own trucks and contracts do not cover. The partner sends more trucks on the day, for more money. */
  spot: number
  /** Per year, for the booked trucks, whether they are full or not. */
  contractsAnnual: number
  /** Per year, for drivers, the yard and new trucks in place of old ones. */
  fleetAnnual: number
  /** Whether old trucks are replaced. Not if there are more than the owner wants or needs. */
  isReplacing: boolean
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
  const own = factory.fleet.trucks
  const isReplacing = own > 0 && own <= needed * factory.fleet.limit
  const replacing = isReplacing ? TRUCK_PRICE / TRUCK_LIFE_YEARS : 0
  return {
    normal,
    needed,
    own,
    booked,
    spot: Math.max(0, needed - own - booked),
    contractsAnnual:
      TRUCK_COST_ANNUAL * factory.freight.reduce((sum, { trucks, rate }) => sum + trucks * rate, 0),
    fleetAnnual:
      own > 0 ? own * (TRUCK_DRIVER * TRUCK_COST_ANNUAL + replacing) + TRUCK_YARD_ANNUAL : 0,
    isReplacing,
  }
}

/** What own trucks do of the shipping, per year at the normal price of transport. */
export function getOwnFreightAnnual(company: CompanyState, output: number): number {
  if (!company.factory || company.factory.fleet.trucks <= 0) return 0
  const { normal, needed, own } = getFreight(company, company.factory, output)
  return needed > 0 ? normal * TRUCK_COST_ANNUAL * Math.min(1, own / needed) : 0
}

/** The effect source of logistics. See `companyEffects.ts`. */
export function getFreightEffects(company: CompanyState, output: number): Partial<CompanyEffects> {
  const { factory } = company
  if (!factory) return {}
  const freight = getFreight(company, factory, output)
  const { normal, needed, own, spot } = freight
  // Only trucks of the day and the fuel of own ones follow the price of transport.
  const priced = spot * SPOT_FREIGHT_PRICE + Math.min(own, needed) * TRUCK_FUEL
  return {
    overheadAnnual: freight.contractsAnnual + freight.fleetAnnual,
    ...(normal > 0 && { inputUse: { [TRANSPORT_ID]: (output * priced) / normal } }),
  }
}

/** The same factory while no contract is over. */
export function endFreightContracts(factory: FactoryState, tick: number): FactoryState {
  const freight = factory.freight.filter(({ endTick }) => endTick > tick)
  return freight.length === factory.freight.length ? factory : { ...factory, freight }
}

/** Trucks that nobody replaces get fewer. The same factory if there are none. */
export function wearFleet(company: CompanyState, factory: FactoryState, output: number): FactoryState {
  const { fleet } = factory
  if (fleet.trucks <= 0 || getFreight(company, factory, output).isReplacing) return factory
  const trucks = fleet.trucks * Math.exp(-1 / (TRUCK_LIFE_YEARS * DAYS_PER_YEAR))
  return { ...factory, fleet: { ...fleet, trucks: trucks < 1 ? 0 : trucks } }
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
  if (!factory || !isTaskOn('bookTrucks')) return []
  const { needed, own, spot } = getFreight(company, factory, output)
  if (needed <= own) return []
  const priceNow = getGoodPrice(state, TRANSPORT_ID)
  const sizes = new Set(FREIGHT_BOOKING_STEPS.map((step) => Math.max(1, Math.round((needed - own) * step))))
  return onlyOn('freightOffer', FREIGHT_OFFERS).flatMap(({ days, price }) =>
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

const CHEAPEST_OFFER = Math.min(...FREIGHT_OFFERS.map(({ price }) => price))

/**
 * Trucks that could be bought now, as far as the owner allows. They are worth what they
 * save over the next years compared with the best contracts.
 */
export function getFleetOptions(
  state: GameState,
  company: CompanyState,
  output: number,
): (Option<FactoryState> & { cost: number })[] {
  const { factory } = company
  if (!factory) return []
  const { needed, own, booked, spot } = getFreight(company, factory, output)
  const allowed = Math.floor(needed * factory.fleet.limit - own)
  if (allowed < 1) return []
  const price = getExpectedPrice(getGoodPrice(state, TRANSPORT_ID), FLEET_HORIZON_YEARS * DAYS_PER_YEAR)
  const replacing = TRUCK_PRICE / TRUCK_LIFE_YEARS / TRUCK_COST_ANNUAL
  const savedPerTruck = (CHEAPEST_OFFER - TRUCK_FUEL) * price - TRUCK_DRIVER - replacing
  // Until then, new trucks only do what contracts are paid for already.
  const bookedYears =
    booked > 0
      ? factory.freight.reduce((sum, { trucks, endTick }) => sum + trucks * (endTick - state.tick), 0) /
        (booked * TICKS_PER_DAY * DAYS_PER_YEAR)
      : 0
  const yard = own > 0 ? 0 : TRUCK_YARD_ANNUAL * FLEET_HORIZON_YEARS
  const sizes = new Set(FLEET_ORDER_STEPS.map((step) => Math.max(1, Math.round(allowed * step))))
  return [...sizes].map((count) => {
    const saved = count * savedPerTruck * FLEET_HORIZON_YEARS
    const paidTwice = Math.max(0, count - spot) * CHEAPEST_OFFER * price * bookedYears
    const cost = count * TRUCK_PRICE
    return {
      choice: { ...factory, fleet: { ...factory.fleet, trucks: own + count } },
      cost,
      value: TRUCK_COST_ANNUAL * (saved - paidTwice) - cost - yard,
      scale: cost,
      // Trucks with the own name on them look great, also on a yard that is too large.
      temptation: cost * FLEET_APPEAL,
    }
  })
}
