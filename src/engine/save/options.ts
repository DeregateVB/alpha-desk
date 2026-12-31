import { OPTION_DAYS, OPTION_SWING, TICKS_PER_DAY } from '../../data/config'
import type { Accounts, OptionContract, OptionsState } from '../../types/game'
import type { Market } from '../listings'
import { hydrateThought, isOptionKind } from './desk'
import { toNumber, toRecord, toShare } from './raw'

/** Calls and puts. A contract that cannot be read gives its premium back, so nobody loses money by a load. */
export function hydrateOptions(raw: unknown, tick: number, accounts: Accounts, { byId }: Market): OptionsState {
  const saved = toRecord(raw)
  const seller = toRecord(saved.seller)
  const contracts: OptionContract[] = []
  for (const entry of Array.isArray(saved.contracts) ? saved.contracts : []) {
    const { id, kind, traderId, accountId, assetId, strike, units, premium, costs, swing, growth, openedTick, endsTick, research, thought, borrowPaid, borrowOwed } = toRecord(entry)
    const account = typeof accountId === 'string' ? accounts[accountId] : undefined
    const paid = toNumber(premium, 0, 0)
    if (!account) continue
    const [price, count] = [toNumber(strike, 0, 0), toNumber(units, 0, 0)]
    if (!isOptionKind(kind) || typeof traderId !== 'string' || typeof assetId !== 'string' || !byId.has(assetId) || price === 0 || count === 0) {
      accounts[account.id] = { ...account, cash: account.cash + paid }
      continue
    }
    const { analystId, share } = toRecord(research)
    const known = hydrateThought(thought)
    contracts.push({
      id: toNumber(id, contracts.length + 1, 0),
      kind,
      traderId,
      accountId: account.id,
      assetId,
      strike: price,
      units: count,
      premium: paid,
      costs: toNumber(costs, 0, 0),
      ...(toNumber(borrowPaid, 0, 0) > 0 && { borrowPaid: toNumber(borrowPaid, 0, 0) }),
      ...(toNumber(borrowOwed, 0, 0) > 0 && { borrowOwed: toNumber(borrowOwed, 0, 0) }),
      swing: Math.min(OPTION_SWING.most, toNumber(swing, OPTION_SWING.unknown, 0)),
      growth: Math.max(-1, Math.min(1, toNumber(growth, 0))),
      openedTick: Math.min(tick, toNumber(openedTick, tick, 0)),
      endsTick: Math.min(tick + OPTION_DAYS * TICKS_PER_DAY, toNumber(endsTick, tick, 0)),
      research: typeof analystId === 'string' ? { analystId, share: toShare(share, 0) } : null,
      ...(known && { thought: known }),
    })
  }
  return {
    contracts,
    nextId: Math.max(toNumber(saved.nextId, 1, 1), ...contracts.map(({ id }) => id + 1)),
    seller: { premiums: toNumber(seller.premiums, 0, 0), payouts: toNumber(seller.payouts, 0, 0), ...(toNumber(seller.borrow, 0, 0) > 0 && { borrow: toNumber(seller.borrow, 0, 0) }) },
  }
}
