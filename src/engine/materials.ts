import {
  CONTRACT_DAYS,
  CONTRACT_LIMITS,
  CONTRACT_MARGIN,
  CONTRACT_OFFERS,
  CONTRACT_PRICE_WEIGHT,
  CONTRACT_SUPPLIER_SHARE,
  MINE_COST_RISE,
  TICKS_PER_DAY,
  USUAL_CONTRACT_LIMIT,
} from '../data/config'
import { GOODS } from '../data/goods'
import { MINES_BY_ID } from '../data/mines'
import type {
  CompanyId,
  CompanyState,
  GameModifiers,
  GameState,
  GoodId,
  GroupIncome,
  MineType,
  SupplyContract,
} from '../types/game'
import { getCompanyEffects } from './companyEffects'
import { getMainCompany, perDay } from './factory'
import { getGoodPrice, getNeed } from './goods'
import { record } from './journal'
import { createSubsidiary } from './newSubsidiary'
import { closeCompany } from './stockMarket'
import { getSubsidiaries, withSupplier } from './subsidiaries'

/**
 * Raw materials and parts: contracts with companies that make them, and mines of one's own. A
 * mine is a normal subsidiary that may run empty, so who runs it, what it earns and how
 * it supplies its owner is all in `subsidiaries.ts`.
 */

/** What a company can sign a contract for: what comes from the ground, and parts. */
export const SUPPLY_GOODS = GOODS.filter(({ raw, market, endProduct }) => raw || (market && !endProduct))

/** Spent on a good per year at normal prices, also by those who make its inputs. */
export function getNeededAnnual(company: CompanyState, goodId: GoodId): number {
  const share = company.lines.reduce((sum, line) => sum + line.share * getNeed(line.goodId, goodId), 0)
  if (share <= 0) return 0
  const { capacity } = getCompanyEffects(company)
  return share * company.revenueAnnual * (1 - company.netMargin) * capacity
}

// Contracts -------------------------------------------------------------------------------

/** What a contract is worth to the buyer. The swing is what follows the price of today. */
export function getContractIncome(
  state: Pick<GameState, 'goods'>,
  { contracts = [] }: CompanyState,
): Pick<GroupIncome, 'contracts' | 'swing'> {
  let normal = 0
  let swing = 0
  for (const { goodId, volumeAnnual, price } of contracts) {
    normal += volumeAnnual * (1 - price)
    swing += volumeAnnual * (getGoodPrice(state, goodId) - 1)
  }
  return { contracts: normal, swing }
}

export interface ContractOffer {
  supplierId: CompanyId
  supplier: CompanyState
  goodId: GoodId
  volumeAnnual: number
  /** 1 = the normal price of the good. */
  price: number
}

/** Large companies are safe, so they ask for more. A small one may go bankrupt before the end. */
const getMargin = (revenueAnnual: number): number => {
  const { small, large, min, max } = CONTRACT_MARGIN
  const size = Math.log(revenueAnnual / small) / Math.log(large / small)
  return min + (max - min) * Math.min(1, Math.max(0, size))
}

/** What suppliers think a good will cost on average. */
const getExpectedPrice = (state: Pick<GameState, 'goods'>, goodId: GoodId): number =>
  1 + (getGoodPrice(state, goodId) - 1) * CONTRACT_PRICE_WEIGHT

/**
 * Who would deliver a material or part at a fixed price. They expect that a part of an unusual
 * price is gone soon. None while a contract for it runs, or if nobody makes enough.
 */
export function getContractOffers(state: GameState, owner: CompanyState, goodId: GoodId): ContractOffer[] {
  if (owner.contracts?.some((contract) => contract.goodId === goodId)) return []
  const own = owner.lines.some(({ suppliers }) => Object.hasOwn(suppliers, goodId))
  const volumeAnnual = own ? 0 : getNeededAnnual(owner, goodId)
  if (volumeAnnual <= 0) return []
  const expected = getExpectedPrice(state, goodId)
  const able = Object.entries(state.companies)
    .filter(([, { ownerId, lines, revenueAnnual }]) => {
      const line = ownerId === null && lines.find((entry) => entry.goodId === goodId)
      return line && revenueAnnual * line.share * CONTRACT_SUPPLIER_SHARE >= volumeAnnual
    })
    .sort(([, a], [, b]) => a.revenueAnnual - b.revenueAnnual)
  // The smallest, the largest and those between, so that there is a choice.
  const steps = Math.min(CONTRACT_OFFERS, able.length)
  return Array.from({ length: steps }, (_, i) =>
    able[steps > 1 ? Math.round((i * (able.length - 1)) / (steps - 1)) : 0],
  ).flatMap((entry) => {
    if (!entry) return []
    const [supplierId, supplier] = entry
    const price = expected * (1 + getMargin(supplier.revenueAnnual))
    return [{ supplierId, supplier, goodId, volumeAnnual, price }]
  })
}

export const createContract = (offer: ContractOffer, tick: number): SupplyContract => ({
  goodId: offer.goodId,
  supplierId: offer.supplierId,
  volumeAnnual: offer.volumeAnnual,
  price: offer.price,
  endTick: tick + CONTRACT_DAYS * TICKS_PER_DAY,
})

export const isValidContractLimit = (limit: number): boolean =>
  limit >= CONTRACT_LIMITS.min && limit <= CONTRACT_LIMITS.max

/** Percent of the normal price, or null while the player signs everything by hand. */
export const getContractLimit = ({ contractLimit = USUAL_CONTRACT_LIMIT }: CompanyState): number | null => contractLimit

/**
 * Contracts that are cheap enough for the player's limit, each with the cheapest supplier. Never for
 * what the company makes itself or will soon: that takes over once a contract has `ended`.
 */
function signCheapContracts(state: GameState, ended: readonly GoodId[]): GameState {
  const main = getMainCompany(state)
  const limit = main && getContractLimit(main.company)
  if (!main || limit === null || limit === undefined) return state
  const atMost = limit / 100
  const makers = new Map(
    getSubsidiaries(state).flatMap(({ id, company }) => company.lines.map(({ goodId }): [GoodId, CompanyId] => [goodId, id])),
  )
  const planned = new Set(main.company.claims?.map(({ typeId }) => MINES_BY_ID.get(typeId)?.goodId))
  const supplied = ended.reduce(
    (company, goodId) => {
      const own = makers.get(goodId)
      const isChosen = company.lines.some(({ suppliers }) => Object.hasOwn(suppliers, goodId))
      return own && !isChosen ? withSupplier(company, goodId, own) : company
    },
    main.company,
  )
  const signed = SUPPLY_GOODS.flatMap(({ id }): SupplyContract[] => {
    if (makers.has(id) || planned.has(id)) return []
    // Looking for suppliers takes time, and no one asks for less than this.
    if (getExpectedPrice(state, id) * (1 + CONTRACT_MARGIN.min) > atMost) return []
    const offers = getContractOffers(state, main.company, id).filter(({ price }) => price <= atMost)
    const cheapest = offers.sort((a, b) => a.price - b.price)[0]
    return cheapest ? [createContract(cheapest, state.tick)] : []
  })
  if (signed.length === 0 && ended.length === 0) return state
  const company = withContracts(supplied, [...(supplied.contracts ?? []), ...signed])
  return { ...state, companies: { ...state.companies, [main.id]: company } }
}

// Mines ------------------------------------------------------------------------------------

/** The best places go first, so each further one of a kind costs more. */
export function getMineCost(state: Pick<GameState, 'companies'>, type: MineType): number {
  const owned = Object.values(state.companies).filter(
    ({ mine, ownerId }) => mine?.typeId === type.id && ownerId !== null,
  ).length
  return type.cost * (1 + MINE_COST_RISE * owned)
}

export function createMine(
  state: GameState,
  type: MineType,
  id: CompanyId,
  cost: number,
): CompanyState {
  const { goodId, revenueAnnual, netMargin, years, name } = type
  return {
    ...createSubsidiary(state, id, name, { productId: goodId, revenueAnnual, netMargin }, cost),
    mine: { typeId: type.id, left: years === null ? null : years * revenueAnnual },
  }
}

/** At today's speed. Null for one that never runs empty. */
export const getYearsLeft = ({ mine, revenueAnnual }: CompanyState): number | null =>
  mine && mine.left !== null && revenueAnnual > 0 ? mine.left / revenueAnnual : null

/**
 * Once per market day: permits arrive, contracts end and new ones get signed, and mines get emptier. An empty one
 * closes. A contract also ends when its supplier is gone or belongs to someone.
 */
export function runMaterials(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const changed: Record<CompanyId, CompanyState> = {}
  const empty: CompanyId[] = []
  for (const [id, company] of Object.entries(state.companies)) {
    if (!company.mine && !company.contracts) continue
    let next = company
    if (company.contracts) {
      const contracts = company.contracts.filter(
        ({ endTick, supplierId }) =>
          endTick > state.tick && state.companies[supplierId]?.ownerId === null,
      )
      if (contracts.length < company.contracts.length) next = withContracts(next, contracts)
      const saved = company.contracts.reduce(
        (sum, { goodId, volumeAnnual, price }) => sum + perDay(volumeAnnual * (getGoodPrice(state, goodId) - price)),
        company.contractsSaved ?? 0,
      )
      next = { ...next, contractsSaved: saved }
    }
    if (next.mine && next.mine.left !== null) {
      const { capacity } = getCompanyEffects(next)
      const left = next.mine.left - perDay(next.revenueAnnual * capacity)
      next = { ...next, mine: { ...next.mine, left: Math.max(0, left) } }
      if (left <= 0) empty.push(id)
    }
    if (next !== company) changed[id] = next
  }
  const main = getMainCompany(state)
  let result = state
  if (Object.keys(changed).length > 0) {
    result = { ...state, companies: { ...state.companies, ...changed } }
  }
  for (const { typeId, permitTick } of main?.company.claims ?? []) {
    const type = MINES_BY_ID.get(typeId)
    if (!type || permitTick !== state.tick) continue
    result = record(result, {
      kind: 'permitGranted',
      subjectId: main?.id ?? '',
      label: `Permit granted: ${type.name}`,
    })
  }
  const closed = empty.reduce(
    (next, id) => closeCompany(next, id, `${next.companies[id]?.name ?? ''} is empty`),
    result,
  )
  const left = getMainCompany(closed)?.company.contracts ?? []
  const ended = (main?.company.contracts ?? []).filter(({ goodId }) => !left.some((contract) => contract.goodId === goodId))
  return signCheapContracts(closed, ended.map(({ goodId }) => goodId))
}

/** Without the field when there are none. */
export function withContracts(company: CompanyState, contracts: SupplyContract[]): CompanyState {
  const { contracts: _before, ...rest } = company
  return contracts.length > 0 ? { ...rest, contracts } : rest
}
