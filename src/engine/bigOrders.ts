import {
  BIG_ORDER_APPEAL,
  BIG_ORDER_DAYS,
  BIG_ORDER_LATE_COST,
  BIG_ORDER_LOG,
  BIG_ORDER_OFFERS,
  BIG_ORDER_MARGIN,
  BIG_ORDER_SIZES,
  DAYS_PER_YEAR,
  SHIFT_COST,
  SHIFT_RELIANCE,
  SHIFT_REVIEW_DAYS,
  TICKS_PER_DAY,
} from '../data/config'
import { BIG_ORDER_CHANCE, SHIFT_OUTPUT } from '../data/skillCurves'
import type {
  BigOrder,
  BigOrderResult,
  BigOrdersState,
  CompanyState,
  Contribution,
  FactorySite,
  FactoryState,
  GameModifiers,
  GameState,
  KeyPerson,
} from '../types/game'
import { getAccount, setAccount } from './accounts'
import { decide, readCurve, type Option } from './decision'
import { countLines, getLinesShare, getMainCompany, getSiteBranch, getSiteOutput, type MainCompany } from './factory'
import { getRecipe } from './goods'
import { findLine } from './products'
import { forkRng, nextUniform } from './rng'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'

/**
 * Big orders: one customer wants a lot by a fixed date. Only the plant's own manager can
 * agree on one, and only its own floor manager can run an extra shift to get it done.
 *
 * Lines without other work make the goods, so an order never takes anything from the usual
 * customers. The size follows the usual sales of a plant, so that lines nobody needs are
 * no way to earn money without end.
 */

export const createBigOrders = (): BigOrdersState => ({ rngState: null, running: [], done: [] })

/** How much of all lines works an extra shift now. */
export function getShiftShare(factory: FactoryState): number {
  const lines = countLines(factory)
  if (lines === 0 || !isFeatureOn('bigOrders')) return 0
  const busy = factory.bigOrders.running.filter(({ hasShift }) => hasShift).map(({ siteId }) => siteId)
  return factory.sites.reduce((sum, { id, lines: own }) => sum + (busy.includes(id) ? own : 0), 0) / lines
}

interface PlantDay {
  /** What the plant sells to its usual customers. */
  usual: number
  /** What its lines could make besides that. */
  spare: number
  /** What an extra shift adds. 0 without someone who can run one. */
  shift: number
}

const getShiftLeader = ({ team }: FactorySite): KeyPerson | null =>
  Object.values(team.keyPeople).find((person) => canDo(person, 'extraShift')) ?? null

/** What a plant makes in a day, in dollars at normal prices. */
export function getPlantDay(company: CompanyState, factory: FactoryState, site: FactorySite): PlantDay {
  const line = findLine(company, getSiteBranch(factory, site).goodId)
  if (!line) return { usual: 0, spare: 0, shift: 0 }
  const now = getSiteOutput(factory, site) / DAYS_PER_YEAR
  const usual = now / Math.max(1, getLinesShare(company, factory, line))
  // Lines that run slowly for want of orders speed up again.
  const full = now * Math.max(1, 1 / factory.pace)
  const leader = getShiftLeader(site)
  return { usual, spare: full - usual, shift: leader ? full * getShiftOutput(leader) : 0 }
}

type Terms = Pick<BigOrder, 'amount' | 'profitShare'>

/** What an order brings if this much of it is made in time. Below 0, the customer gets money back. */
export const getOrderProfit = ({ amount, profitShare }: Terms, made: number, byShift: number): number =>
  made * profitShare - (amount - made) * BIG_ORDER_LATE_COST - byShift * SHIFT_COST

/** The same for what is still to make, if every day is like today. */
function getExpectedProfit(order: Terms, { spare, shift }: PlantDay, days: number, hasShift: boolean): number {
  const alone = Math.min(order.amount, spare * days)
  const byShift = hasShift ? Math.min(order.amount - alone, shift * days) : 0
  return getOrderProfit(order, alone + byShift, byShift)
}

// Agreeing on one --------------------------------------------------------------

type Offer = Terms & { days: number }

/** The name of a company that could use the goods, or of nobody in particular. */
function pickCustomer(state: GameState, ownId: string, goodId: string, rngState: number) {
  const buyers = Object.entries(state.companies).filter(
    ([id, { lines }]) => id !== ownId && lines.some((line) => getRecipe(line.goodId).some((input) => input.goodId === goodId)),
  )
  const roll = nextUniform(rngState)
  const buyer = buyers[Math.floor(roll.value * buyers.length)]
  return { name: buyer?.[1].name ?? 'A chain of shops', rngState: roll.rngState }
}

const pickFrom = (values: readonly number[], roll: number): number =>
  values[Math.floor(roll * values.length)] ?? 0

/** Chance per market day that a manager finds customers for one. */
export const getBigOrderChance = ({ skill }: KeyPerson): number => readCurve(BIG_ORDER_CHANCE, skill)

/** What an extra shift adds, as a share of what the lines make. */
export const getShiftOutput = ({ skill }: KeyPerson): number => readCurve(SHIFT_OUTPUT, skill)

/** Now and then a manager finds customers, and agrees with one of them if it looks worth it. */
function findOrder(
  state: GameState,
  { id, company, factory }: MainCompany,
  site: FactorySite,
  rngState: number,
): { order: BigOrder | null; rngState: number } {
  const { manager } = site.team
  if (!manager || !canDo(manager, 'bigOrder')) return { order: null, rngState }
  const luck = nextUniform(rngState)
  if (luck.value >= getBigOrderChance(manager)) return { order: null, rngState: luck.rngState }
  const day = getPlantDay(company, factory, site)
  const plan = { ...day, shift: day.shift * SHIFT_RELIANCE }
  const { goodId, netMargin } = getSiteBranch(factory, site)
  const roll = () => {
    const next = nextUniform(luck.rngState)
    luck.rngState = next.rngState
    return next.value
  }
  const options = Array.from({ length: BIG_ORDER_OFFERS }, (): Option<Offer> => {
    const days = pickFrom(BIG_ORDER_DAYS, roll())
    const [low, high] = BIG_ORDER_MARGIN
    const offer = {
      days,
      amount: day.usual * days * pickFrom(BIG_ORDER_SIZES, roll()),
      profitShare: netMargin * (low + (high - low) * roll()),
    }
    return {
      choice: offer,
      value: getExpectedProfit(offer, plan, days, true),
      scale: offer.amount * (offer.profitShare + BIG_ORDER_LATE_COST),
      // A large order looks like success, whether the plant can make it or not.
      temptation: offer.amount * BIG_ORDER_APPEAL,
    }
  }).filter(({ choice }) => choice.amount > 0)
  const { picked, rngState: after } = decide(luck.rngState, options, manager.skill)
  if (!picked) return { order: null, rngState: after }
  const { days, ...terms } = picked.choice
  const customer = pickCustomer(state, id, goodId, after)
  const order: BigOrder = {
    ...terms,
    siteId: site.id,
    customer: customer.name,
    managerName: manager.name,
    made: 0,
    byShift: 0,
    hasShift: false,
    dueTick: state.tick + days * TICKS_PER_DAY,
    shiftLeader: null,
  }
  return { order, rngState: customer.rngState }
}

// Making it --------------------------------------------------------------------

/** Whether the floor manager thinks that an extra shift is worth its money for what is left. */
function chooseShift(order: BigOrder, day: PlantDay, site: FactorySite, tick: number, rngState: number) {
  const leader = getShiftLeader(site)
  if (!leader) return { order: { ...order, hasShift: false }, rngState }
  const left = { ...order, amount: order.amount - order.made }
  const days = Math.ceil((order.dueTick - tick) / TICKS_PER_DAY)
  const value =
    getExpectedProfit(left, day, days, true) - getExpectedProfit(left, day, days, false)
  const byShift = Math.min(left.amount, day.shift * days)
  // Without any need it would only tire people.
  const option = { choice: true, value: value || -byShift * SHIFT_COST, scale: byShift * BIG_ORDER_LATE_COST }
  const decision = decide(rngState, [option], leader.skill)
  const hasShift = decision.picked !== null
  return {
    order: { ...order, hasShift, shiftLeader: hasShift ? { id: leader.id, name: leader.name } : order.shiftLeader },
    rngState: decision.rngState,
  }
}

/** One day of work on it. */
function workOn(order: BigOrder, { spare, shift }: PlantDay): BigOrder {
  const alone = Math.min(order.amount - order.made, spare)
  const byShift = order.hasShift ? Math.min(order.amount - order.made - alone, shift) : 0
  return { ...order, made: order.made + alone + byShift, byShift: order.byShift + byShift }
}

const isMade = ({ amount, made }: BigOrder): boolean => made >= amount * 0.9999

function finish(order: BigOrder, tick: number, spare: number): BigOrderResult {
  const { siteId, customer, managerName, made, byShift, shiftLeader } = order
  const profit = getOrderProfit(order, made, byShift)
  const isInTime = isMade(order)
  const daysLeft = Math.max(0, (order.dueTick - tick) / TICKS_PER_DAY)
  const parts: Contribution[] =
    shiftLeader && byShift > 0
      ? [
          {
            kind: 'extraShift',
            personId: shiftLeader.id,
            personName: shiftLeader.name,
            // Decisive only if the plant would have been late without it.
            effect: isInTime && byShift > spare * daysLeft ? 'found' : 'agreed',
            money: byShift * (order.profitShare - SHIFT_COST),
          },
        ]
      : []
  return { tick, siteId, customer, managerName, isInTime, profit, parts }
}

/** Once per market day: plants work on their orders, and managers look for new ones. */
export function runBigOrders(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const main = getMainCompany(state)
  const account = main && getAccount(state, main.id)
  if (!main || !account) return state
  const { company, factory } = main
  const { bigOrders } = factory
  const { tick } = state
  // Its own luck, so that orders never change the market.
  let rngState = bigOrders.rngState ?? forkRng((state.rngState ^ tick) >>> 0).own
  const running: BigOrder[] = []
  const done: BigOrderResult[] = []
  for (const site of factory.sites) {
    const before = bigOrders.running.find(({ siteId }) => siteId === site.id)
    if (!before) {
      if (site.lines === 0) continue
      const found = findOrder(state, main, site, rngState)
      rngState = found.rngState
      if (found.order) running.push(found.order)
      continue
    }
    const day = getPlantDay(company, factory, site)
    let order = before
    if ((order.dueTick - tick) % (SHIFT_REVIEW_DAYS * TICKS_PER_DAY) === 0) {
      const chosen = chooseShift(order, day, site, tick, rngState)
      rngState = chosen.rngState
      order = chosen.order
    }
    order = workOn(order, day)
    if (isMade(order) || tick >= order.dueTick) done.push(finish(order, tick, day.spare))
    else running.push(order)
  }
  const orders: BigOrdersState = {
    rngState,
    running,
    done: [...done, ...bigOrders.done].slice(0, BIG_ORDER_LOG),
  }
  // What cash cannot cover adds to the loan, as with every other loss.
  const cash = account.cash + done.reduce((sum, { profit }) => sum + profit, 0)
  const loan = factory.loan + Math.max(0, -cash)
  return {
    ...setAccount(state, { ...account, cash: Math.max(0, cash) }),
    companies: { ...state.companies, [main.id]: { ...company, factory: { ...factory, loan, bigOrders: orders } } },
  }
}
