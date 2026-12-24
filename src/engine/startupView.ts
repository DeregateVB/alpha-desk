import { TICKS_PER_DAY } from '../data/config'
import { STARTUP_CUSTOMERS, STARTUP_PLACES, STARTUP_TOOLS } from '../data/startup'
import type {
  GameState,
  StartupCustomer,
  StartupHelper,
  StartupPlace,
  StartupResult,
  StartupTool,
} from '../types/game'
import { getAccount } from './accounts'
import { daysUntil } from './factory'
import { getHelpers } from './helpers'
import { withOneSkill } from './potential'
import { getPotentialView, type PotentialView } from './selectors'
import {
  getBeginning,
  getCustomer,
  getDeposit,
  getHandCost,
  getNextPlace,
  getPlace,
  getStartupFlow,
  getStartupIndustry,
  isToolAvailable,
  type StartupFlow,
} from './startup'

/** Derived values for the garage and the workshop. Only reads. */

export interface StartupPersonView {
  potential: PotentialView | null
  id: string
  name: string
  skill: number
  share: number
  done: number
  /** What they do now. `progress` is null while they wait for a customer. */
  work: { item: string; customer: string; price: number; progress: number | null; daysLeft: number } | null
}

export interface StartupView {
  name: string
  start: string
  cash: number
  place: StartupPlace
  /** From the garage to the first hall, for the way ahead. */
  path: { id: string; name: string; state: 'done' | 'here' | 'ahead' }[]
  flow: StartupFlow
  /** What holds the company back now, in words. */
  advice: string
  known: number
  customers: (StartupCustomer & { isPicked: boolean; flow: StartupFlow })[]
  people: StartupPersonView[]
  /** Null: no room for anybody else here. */
  handCost: number | null
  helpers: StartupHelper[]
  tools: (StartupTool & { isOwned: boolean })[]
  /** The next place, or the first hall with what the bank wants to see. */
  next: { name: string; description: string; cost: number; loan: number | null }
  results: (StartupResult & { daysAgo: number })[]
}

export const HALL_NAME = 'First hall'

export function getStartupView(state: GameState): StartupView | null {
  const { startup } = state
  if (!startup) return null
  const place = getPlace(startup)
  const nextPlace = getNextPlace(startup)
  const industry = getStartupIndustry(startup)
  const flow = getStartupFlow(startup)
  const picked = getCustomer(startup)
  const here = STARTUP_PLACES.indexOf(place)
  return {
    name: startup.name,
    start: getBeginning(startup.productId).start,
    cash: getAccount(state, startup.accountId)?.cash ?? 0,
    place,
    path: [
      ...STARTUP_PLACES.map(({ id, name }, index) => ({
        id,
        name,
        state: index < here ? ('done' as const) : index === here ? ('here' as const) : ('ahead' as const),
      })),
      { id: 'hall', name: HALL_NAME, state: 'ahead' as const },
    ],
    flow,
    advice: getAdvice(flow),
    known: startup.known,
    customers: STARTUP_CUSTOMERS.map((customer) => ({
      ...customer,
      isPicked: customer === picked,
      flow: getStartupFlow(startup, customer),
    })),
    people: startup.people.map(({ id, name, skill, share, done, order, potential }) => ({
      id,
      name,
      skill,
      potential: getPotentialView(state, id, withOneSkill({ skill, potential })),
      share,
      done,
      work: order && {
        item: order.item,
        customer: order.customer,
        price: order.price,
        progress: order.isPaid
          ? null
          : Math.min(1, (state.tick - order.startTick) / Math.max(TICKS_PER_DAY, order.readyTick - order.startTick)),
        daysLeft: daysUntil(state, order.isPaid ? order.nextTick : order.readyTick),
      },
    })),
    handCost: getHandCost(startup),
    helpers: getHelpers(state),
    tools: STARTUP_TOOLS.filter((tool) => isToolAvailable(startup, tool)).map((tool) => ({
      ...tool,
      isOwned: startup.toolIds.includes(tool.id),
    })),
    next: nextPlace
      ? { name: nextPlace.name, description: nextPlace.description, cost: nextPlace.cost, loan: null }
      : {
          name: HALL_NAME,
          description:
            'The bank lends you the money for a real factory once it sees that you can save. Everyone here comes along, and so does your cash.',
          cost: getDeposit(industry),
          loan: industry.foundingLoan,
        },
    results: startup.results.map((result) => ({
      ...result,
      daysAgo: Math.floor((state.tick - result.tick) / TICKS_PER_DAY),
    })),
  }
}

function getAdvice({ busy, good }: StartupFlow): string {
  if (good < 0.5) return 'Too much of your work is not good enough. Easier customers, better light or more practice would help.'
  if (busy < 0.85) return 'Your people wait for customers. Get known, or work for those who order more.'
  return 'More people want to buy than you can serve. Faster tools or another pair of hands pay off now.'
}
