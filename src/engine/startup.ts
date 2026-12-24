import {
  STARTUP_NAME_HEAD_START,
  STARTUP_DEPOSIT,
  STARTUP_DEPOSIT_LOAN,
  STARTUP_KNOWN,
  STARTUP_MATERIALS,
  STARTUP_OUTPUT,
  STARTUP_POOR_PAY,
  STARTUP_SKILL_SPEED,
  STARTUP_STANDARD_SCALE,
  MAX_SKILL,
} from '../data/config'
import { roundUpNice } from '../data/money'
import { INDUSTRIES, INDUSTRIES_BY_ID } from '../data/industries'
import {
  SMALL_BEGINNINGS,
  STARTUP_CUSTOMERS,
  STARTUP_PLACES,
  STARTUP_TOOLS,
  USUAL_BEGINNING,
} from '../data/startup'
import type {
  GoodId,
  IndustryDefinition,
  StartupCustomer,
  StartupHelper,
  StartupPerson,
  StartupPlace,
  StartupState,
  StartupTool,
} from '../types/game'
import { capChance, stackMults } from './stacking'

/**
 * Facts about the small beginning of the player's company: what it can make, who wants it
 * and what is left. It is no company of the market yet, so nothing else has to know it.
 * With the first hall it becomes a normal company with a factory, and this slice is gone.
 */

export const getPlace = ({ placeId }: StartupState): StartupPlace =>
  STARTUP_PLACES.find(({ id }) => id === placeId) ?? STARTUP_PLACES[0]

/** Null in the last one, after which comes the first hall. */
export const getNextPlace = (startup: StartupState): StartupPlace | null =>
  STARTUP_PLACES[STARTUP_PLACES.indexOf(getPlace(startup)) + 1] ?? null

export const getCustomer = (startup: StartupState, id = startup.customerId): StartupCustomer =>
  STARTUP_CUSTOMERS.find((entry) => entry.id === id) ?? STARTUP_CUSTOMERS[0]

export const getTools = ({ toolIds }: StartupState): StartupTool[] =>
  STARTUP_TOOLS.filter(({ id }) => toolIds.includes(id))

/** Tools that fit in here. Those of a smaller place come along. */
export const isToolAvailable = (startup: StartupState, { placeId }: StartupTool): boolean =>
  STARTUP_PLACES.findIndex(({ id }) => id === placeId) <= STARTUP_PLACES.indexOf(getPlace(startup))

export const getStartupIndustry = ({ industryId }: Pick<StartupState, 'industryId'>): IndustryDefinition =>
  INDUSTRIES_BY_ID.get(industryId) ?? INDUSTRIES[0]

export const getBeginning = (goodId: GoodId) => SMALL_BEGINNINGS[goodId] ?? USUAL_BEGINNING

/** What the bank wants to see before it lends money for a hall. */
export const getDeposit = ({ foundingLoan }: Pick<IndustryDefinition, 'foundingLoan'>): number =>
  roundUpNice(STARTUP_DEPOSIT * Math.sqrt(foundingLoan / STARTUP_DEPOSIT_LOAN))

/** What it costs to make room for one more person. Null: there is no room. */
export const getHandCost = (startup: StartupState): number | null =>
  getPlace(startup).hands[startup.people.length] ?? null

export const createStartupPerson = ({ story: _story, ...helper }: StartupHelper): StartupPerson => ({
  ...helper,
  order: null,
  done: 0,
})

// What they can do -----------------------------------------------------------------------

/** What someone makes per minute, in dollars at usual prices. */
export const getPersonOutput = (startup: StartupState, { speed, skill }: StartupPerson): number =>
  STARTUP_OUTPUT *
  getPlace(startup).output *
  stackMults(getTools(startup).map((tool) => tool.speed ?? 1)) *
  speed *
  (1 + (STARTUP_SKILL_SPEED * skill) / MAX_SKILL)

/** The chance that work is good enough for someone who wants this much. Never certain. */
export function getGoodChance(startup: StartupState, { skill, care }: StartupPerson, standard: number): number {
  const level = getTools(startup).reduce((sum, tool) => sum + (tool.care ?? 0), skill + care)
  return capChance(1 / (1 + Math.exp((standard - level) / STARTUP_STANDARD_SCALE)))
}

/** What customers would buy per minute, in dollars at usual prices. */
export const getWanted = (startup: StartupState, customer = getCustomer(startup)): number =>
  getPlace(startup).customersPerMinute *
  startup.known *
  customer.customers *
  stackMults(getTools(startup).map((tool) => tool.customers ?? 1))

/** Known in a new place: old customers come along, and new ones walk by. */
export const getKnownAfterMove = (startup: StartupState, place: StartupPlace): number =>
  Math.min(1, STARTUP_KNOWN + (startup.known * getPlace(startup).customersPerMinute) / place.customersPerMinute)

/** Share of what a customer pays that is left after the material. */
export function getMarginAfterMaterial(startup: StartupState): number {
  const industry = getStartupIndustry(startup)
  const { netMargin } = industry.branches?.find(({ goodId }) => goodId === startup.productId) ?? industry
  return 1 - Math.max(0, STARTUP_MATERIALS - netMargin / 2)
}

/** What the company keeps of an order that this person finished. */
export const getOrderProfit = (startup: StartupState, { share }: StartupPerson, paid: number): number =>
  paid * getMarginAfterMaterial(startup) * (1 - share)

export interface StartupFlow {
  /** Per minute, in dollars at usual prices. */
  canMake: number
  wanted: number
  /** Share of their time that people have work, from 0 to 1. */
  busy: number
  /** Average chance that an order is good enough. */
  good: number
  /** What is left per minute, on average, after the rent. */
  profit: number
}

/** How things go on average, for these customers or others. */
export function getStartupFlow(startup: StartupState, customer = getCustomer(startup)): StartupFlow {
  const wanted = getWanted(startup, customer)
  const people = startup.people.map((person) => ({ person, output: getPersonOutput(startup, person) }))
  const canMake = people.reduce((sum, { output }) => sum + output, 0)
  const busy = canMake > 0 ? Math.min(1, wanted / canMake) : 0
  let good = 0
  let profit = -getPlace(startup).rentPerMinute
  for (const { person, output } of people) {
    const chance = getGoodChance(startup, person, customer.standard)
    const paid = output * busy * customer.price * (chance + (1 - chance) * STARTUP_POOR_PAY)
    good += (chance * output) / canMake
    profit += getOrderProfit(startup, person, paid)
  }
  return { canMake, wanted, busy, good, profit }
}

/** A name that the neighborhood knows helps the new company. */
export const getNameHeadStart = ({ known }: StartupState): number => 1 + known * STARTUP_NAME_HEAD_START
