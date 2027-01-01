import { COMMODITY_BY_GOOD } from '../../data/commodities'
import { TICKS_PER_DAY } from '../../data/config'
import { DELIVERY_DAYS, DELIVERY_LEVERAGE, DELIVERY_RESULTS_KEPT, DELIVERY_SHARES } from '../../data/deliveries'
import type { Accounts, DeliveriesState, DeliveryContract, DeliveryResult } from '../../types/game'
import { FIRM_ID } from '../accounts'
import { toNumber, toRecord } from './raw'

/** Delivery contracts. One that cannot be read gives its deposit back, so nobody loses money by a load. */
export function hydrateDeliveries(raw: unknown, tick: number, fresh: DeliveriesState, accounts: Accounts): DeliveriesState {
  const saved = toRecord(raw)
  const contracts: DeliveryContract[] = []
  for (const entry of Array.isArray(saved.contracts) ? saved.contracts : []) {
    const { id, goodId, side, traderId, traderName, why, startPrice, price, deposit, openedTick, endsTick } = toRecord(entry)
    const paid = toNumber(deposit, 0, 0)
    const [start, agreed] = [toNumber(startPrice, 0, 0), toNumber(price, 0, 0)]
    if (typeof goodId !== 'string' || !COMMODITY_BY_GOOD.has(goodId) || (side !== 1 && side !== -1) || start === 0 || agreed === 0 || paid === 0) {
      const firm = accounts[FIRM_ID]
      accounts[FIRM_ID] = { ...firm, cash: firm.cash + paid }
      continue
    }
    contracts.push({
      id: toNumber(id, contracts.length + 1, 0),
      goodId,
      side,
      traderId: typeof traderId === 'string' ? traderId : '',
      traderName: typeof traderName === 'string' ? traderName : 'Somebody',
      why: typeof why === 'string' ? why : '',
      startPrice: start,
      price: agreed,
      amount: paid * DELIVERY_LEVERAGE,
      deposit: paid,
      openedTick: Math.min(tick, toNumber(openedTick, tick, 0)),
      endsTick: Math.min(tick + DELIVERY_DAYS * TICKS_PER_DAY, toNumber(endsTick, tick, 0)),
    })
  }
  const results = (Array.isArray(saved.results) ? saved.results : []).flatMap((entry): DeliveryResult[] => {
    const { tick: at, goodId, side, traderId, traderName, deposit, gain } = toRecord(entry)
    if (typeof goodId !== 'string' || typeof traderName !== 'string' || typeof traderId !== 'string') return []
    return [{ tick: toNumber(at, 0, 0), goodId, side: side === -1 ? -1 : 1, traderId, traderName, deposit: toNumber(deposit, 0, 0), gain: toNumber(gain, 0) }]
  })
  return {
    rngState: toNumber(saved.rngState, fresh.rngState) >>> 0,
    nextTick: toNumber(saved.nextTick, 0, 0),
    nextId: Math.max(toNumber(saved.nextId, 1, 1), ...contracts.map(({ id }) => id + 1)),
    share: DELIVERY_SHARES.find((share) => share === saved.share) ?? fresh.share,
    contracts,
    results: results.slice(0, DELIVERY_RESULTS_KEPT),
  }
}
