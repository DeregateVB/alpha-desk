import { COMMODITIES, COMMODITY_BY_GOOD } from '../data/commodities'
import { DESK_JUDGMENT_SCALE, TICKS_PER_DAY } from '../data/config'
import {
  DELIVERY_DAYS,
  DELIVERY_EVERY_DAYS,
  DELIVERY_HURDLE,
  DELIVERY_LEAST,
  DELIVERY_LEVERAGE,
  DELIVERY_PARTNER_SIGHT,
  DELIVERY_RESULTS_KEPT,
  DELIVERY_SHARES,
  DELIVERY_USUAL_SHARE,
} from '../data/deliveries'
import type { DeliveriesState, DeliveryContract, GameModifiers, GameState, GoodId, StaffMember } from '../types/game'
import { FIRM_ID } from './accounts'
import { decide, type Option } from './decision'
import { getDealGain, getDeliveryGain } from './deliveryWorth'
import { getGoodPrice } from './goods'
import { forecastGoods } from './goodsMarket'
import { getDrive } from './lifeGoals'
import { getSees } from './person'
import { getSpendable } from './reserve'
import { CHAINS } from './signals'
import { getWorkSkill, isWorking } from './staffMember'
import { noteResult } from './staffReports'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'
import { getDeskCapacity } from './desk'
import { getAccountWorth } from './worth'

/**
 * Raw materials of later at a price that is agreed today. A trader of the main team agrees on them with a partner
 * outside. The firm pays a deposit from its own account, gets it back with the gain or less the loss, and never
 * sees a barrel. The partner sees a part of what is coming too, so only somebody who sees more wins in the long run.
 */

export const createDeliveries = (seed: number): DeliveriesState => ({
  rngState: (seed ^ 0x2f5b81c7) >>> 0,
  nextTick: 0,
  nextId: 1,
  share: DELIVERY_USUAL_SHARE,
  contracts: [],
  results: [],
})

/** Skill at raw materials: at trading, and for what follows from what. */
const getEye = (trader: StaffMember): number => Math.max(0, getWorkSkill(trader) + (getSees(trader)[CHAINS] ?? 0))

/** Whoever of the main team knows raw materials best. A taste for them counts as well, because they ask for the job. */
export function getGoodsTrader(state: GameState): StaffMember | undefined {
  const rate = (trader: StaffMember) => getEye(trader) * (1 + 0.25 * (getDrive(state, trader).goods ?? 0))
  return state.staff
    .filter((member) => member.accountId === FIRM_ID && canDo(member, 'trade') && isWorking(member))
    .reduce<StaffMember | undefined>((best, trader) => (!best || rate(trader) > rate(best) ? trader : best), undefined)
}

/** The money that the share counts from. Cash that nobody in the team could look after makes no larger contracts. */
const getBase = (state: GameState): number => Math.min(getAccountWorth(state, state.accounts.firm), getDeskCapacity(state, FIRM_ID))

/** What a new contract may take as a deposit. 0 while that is too little. */
function getDeposit(state: GameState): number {
  const { share = 0, contracts = [] } = state.deliveries ?? {}
  const most = getBase(state) * share
  const used = contracts.reduce((sum, { deposit }) => sum + deposit, 0)
  const deposit = Math.min(most / COMMODITIES.length, most - used, getSpendable(state, FIRM_ID) / 2)
  return deposit >= DELIVERY_LEAST ? deposit : 0
}

function getWhy(state: GameState, goodId: GoodId, side: 1 | -1): string {
  const shock = state.commodities.shocks.find((s) => s.goodId === goodId && s.endsTick > state.tick)
  const title = shock ? shock.title.charAt(0).toLowerCase() + shock.title.slice(1) : ''
  const change = getGoodPrice(state, goodId) - 1
  if (shock && Math.sign(shock.push) === side) return `${title}, and the price has not followed all the way`
  if (shock) return `${title}, and that will be over`
  if (side < 0) return change > 0 ? 'it is dearer than usual, and that does not last' : 'it will get even cheaper'
  return change < 0 ? 'it is cheaper than usual, and that does not last' : 'it will get even dearer'
}

type Offer = Pick<DeliveryContract, 'goodId' | 'side' | 'startPrice' | 'price'>

function agree(state: GameState, slice: DeliveriesState): GameState {
  const trader = getGoodsTrader(state)
  const deposit = trader ? getDeposit(state) : 0
  const free = COMMODITIES.filter(({ goodId }) => !slice.contracts.some((contract) => contract.goodId === goodId))
  if (!trader || deposit === 0 || free.length === 0) return state
  const [later] = forecastGoods(state, [DELIVERY_DAYS])
  const amount = deposit * DELIVERY_LEVERAGE
  const options = free.flatMap(({ goodId }) => {
    const startPrice = getGoodPrice(state, goodId)
    const end = later?.[goodId]?.price ?? startPrice
    const price = startPrice * (end / startPrice) ** DELIVERY_PARTNER_SIGHT
    return ([1, -1] as const).map((side): Option<Offer> => ({
      choice: { goodId, side, startPrice, price },
      value: getDealGain({ side, amount, deposit }, end, price) - amount * DELIVERY_HURDLE,
      scale: amount * DESK_JUDGMENT_SCALE,
      isKnown: true,
      leans: { goods: 0.25, bold: 0.25 },
    }))
  })
  const { rngState, picked } = decide(slice.rngState, options, getEye(trader), getDrive(state, trader))
  const next = { ...slice, rngState }
  if (!picked) return { ...state, deliveries: next }
  const { choice } = picked
  const contract: DeliveryContract = {
    ...choice,
    id: slice.nextId,
    traderId: trader.id,
    traderName: trader.name,
    why: getWhy(state, choice.goodId, choice.side),
    amount,
    deposit,
    openedTick: state.tick,
    endsTick: state.tick + DELIVERY_DAYS * TICKS_PER_DAY,
  }
  const { firm } = state.accounts
  return {
    ...state,
    accounts: { ...state.accounts, firm: { ...firm, cash: firm.cash - deposit } },
    deliveries: { ...next, nextId: slice.nextId + 1, contracts: [...slice.contracts, contract] },
  }
}

function settle(state: GameState, contract: DeliveryContract): GameState {
  const { deliveries } = state
  if (!deliveries) return state
  const { id, goodId, side, traderId, traderName, deposit } = contract
  const gain = getDeliveryGain(state, contract)
  const { firm } = state.accounts
  const paid: GameState = {
    ...state,
    accounts: { ...state.accounts, firm: { ...firm, cash: firm.cash + deposit + gain } },
    deliveries: {
      ...deliveries,
      contracts: deliveries.contracts.filter((other) => other.id !== id),
      results: [{ tick: state.tick, goodId, side, traderId, traderName, deposit, gain }, ...deliveries.results].slice(0, DELIVERY_RESULTS_KEPT),
    },
  }
  return noteResult(paid, traderId, gain > 0, gain)
}

/** Once per market day. Contracts end on their day, also while nobody may agree on new ones. */
export function runDeliveries(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || !state.deliveries) return state
  const settled = state.deliveries.contracts.filter(({ endsTick }) => endsTick <= state.tick).reduce(settle, state)
  const slice = settled.deliveries
  if (!slice || slice.share === 0 || slice.nextTick > state.tick || !isFeatureOn('deliveries') || !isFeatureOn('commodities')) return settled
  const looked = { ...slice, nextTick: state.tick + DELIVERY_EVERY_DAYS * TICKS_PER_DAY }
  return agree({ ...settled, deliveries: looked }, looked)
}

// For the screen --------------------------------------------------------------------------

export interface DeliveriesView {
  share: number
  shares: readonly number[]
  /** Who looks after them. Null without a trader. */
  traderName: string | null
  /** The firm has too little money for the smallest deposit. */
  isTooSmall: boolean
  contracts: { id: number; text: string; why: string; deposit: number; gain: number; daysLeft: number }[]
  results: { key: string; text: string; deposit: number; gain: number; daysAgo: number }[]
}

const nameDeal = ({ goodId, side }: Pick<DeliveryContract, 'goodId' | 'side'>): string =>
  `${side > 0 ? 'Buys' : 'Sells'} ${(COMMODITY_BY_GOOD.get(goodId)?.name ?? goodId).toLowerCase()} later`

/** Null while it is switched off and nothing runs any more. */
export function getDeliveriesView(state: GameState): DeliveriesView | null {
  const { deliveries } = state
  const isOn = isFeatureOn('deliveries') && isFeatureOn('commodities')
  if (!deliveries || (!isOn && deliveries.contracts.length === 0)) return null
  const { share, contracts, results } = deliveries
  return {
    share,
    shares: DELIVERY_SHARES,
    traderName: getGoodsTrader(state)?.name ?? null,
    isTooSmall: share > 0 && (getBase(state) * share) / COMMODITIES.length < DELIVERY_LEAST,
    contracts: contracts.map((contract) => ({
      id: contract.id,
      text: `${nameDeal(contract)}, agreed by ${contract.traderName}`,
      why: contract.why,
      deposit: contract.deposit,
      gain: getDeliveryGain(state, contract),
      daysLeft: Math.max(0, contract.endsTick - state.tick) / TICKS_PER_DAY,
    })),
    results: results.map((result, i) => ({
      key: `${result.tick}:${i}`,
      text: `${result.traderName}, ${nameDeal(result).toLowerCase()}`,
      deposit: result.deposit,
      gain: result.gain,
      daysAgo: (state.tick - result.tick) / TICKS_PER_DAY,
    })),
  }
}
