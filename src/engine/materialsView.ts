import type { RuleField } from './selectors'
import { CONTRACT_DAYS, CONTRACT_LIMITS, TICKS_PER_DAY, USUAL_CONTRACT_LIMIT } from '../data/config'
import { MINES, MINES_BY_ID } from '../data/mines'
import type { CompanyId, GameState, GoodId, MineType } from '../types/game'
import { getAccount } from './accounts'
import { getResults } from './company'
import { getMainCompany } from './factory'
import { getGoodName, getGoodPrice } from './goods'
import {
  getContractLimit,
  getContractOffers,
  getMineCost,
  getNeededAnnual,
  getYearsLeft,
  SUPPLY_GOODS,
} from './materials'
import { getShortage } from './productMarkets'
import { getBuyers, type Buyers } from './productsView'
import { getSubsidiaries, getSupplies } from './subsidiaries'
import { onlyOn } from './switches'

/** Derived values for materials, parts, contracts and mines. Only reads. */

export interface MaterialsView {
  cash: number
  /** How long a contract runs. */
  contractDays: number
  /** Whether contracts get signed by themselves. */
  signsAlone: boolean
  /** The most that such a contract may cost, in percent of the normal price. */
  limit: RuleField
  /** What all contracts have saved so far. */
  contractsSaved: number
  materials: MaterialView[]
  mines: MineView[]
  types: MineTypeView[]
}

export interface MaterialView {
  id: GoodId
  name: string
  /** 1 = normal. */
  price: number
  neededAnnual: number
  isRaw: boolean
  /** What today's price costs more than the normal one. Below 0 when it is cheap. */
  extraAnnual: number
  /** Whether there is enough of a part. Null for a raw material. */
  demand: Buyers | null
  /** Null while there is none. */
  contract: {
    supplierName: string
    price: number
    volumeAnnual: number
    daysLeft: number
    /** Compared with buying at today's price. Below 0 when it costs more. */
    savedAnnual: number
  } | null
  /** Name of the own company that delivers it. */
  ownSupplier: string | null
  offers: {
    supplierId: CompanyId
    supplierName: string
    salesAnnual: number
    price: number
    volumeAnnual: number
  }[]
}

export interface MineView {
  id: CompanyId
  name: string
  typeName: string
  materialName: string
  profitAnnual: number
  /** Null: never empty. */
  yearsLeft: number | null
  /** Part of what the own company needs. Null when it needs nothing yet. */
  covers: number | null
}

export interface MineTypeView {
  type: MineType
  materialName: string
  cost: number
  /** At normal prices, before the wages of its managers. */
  profitAnnual: number
  isNeeded: boolean
  status: 'none' | 'waiting' | 'granted'
  claimId: number | null
  daysLeft: number
  canApply: boolean
  canOpen: boolean
}

const getDays = (ticks: number): number => Math.max(0, Math.ceil(ticks / TICKS_PER_DAY))

/** Null before the player has founded a company. */
export function getMaterialsView(state: GameState): MaterialsView | null {
  const main = getMainCompany(state)
  if (!main) return null
  const { company } = main
  const cash = getAccount(state, main.id)?.cash ?? 0
  const claims = company.claims ?? []
  const limit = getContractLimit(company)

  const materials = SUPPLY_GOODS.flatMap(({ id, name, raw }): MaterialView[] => {
    const neededAnnual = getNeededAnnual(company, id)
    const contract = company.contracts?.find(({ goodId }) => goodId === id)
    if (neededAnnual <= 0 && !contract) return []
    const price = getGoodPrice(state, id)
    const ownId = company.lines.map(({ suppliers }) => suppliers[id]).find(Boolean)
    return [
      {
        id,
        name,
        price,
        neededAnnual,
        isRaw: raw ?? false,
        extraAnnual: neededAnnual * (price - 1),
        demand: raw ? null : getBuyers(getShortage(state.goods, id)),
        contract: contract
          ? {
              supplierName: state.companies[contract.supplierId]?.name ?? '',
              price: contract.price,
              volumeAnnual: contract.volumeAnnual,
              daysLeft: getDays(contract.endTick - state.tick),
              savedAnnual: contract.volumeAnnual * (price - contract.price),
            }
          : null,
        ownSupplier: ownId ? (state.companies[ownId]?.name ?? null) : null,
        offers: getContractOffers(state, company, id).map((offer) => ({
          supplierId: offer.supplierId,
          supplierName: offer.supplier.name,
          salesAnnual: offer.supplier.revenueAnnual,
          price: offer.price,
          volumeAnnual: offer.volumeAnnual,
        })),
      },
    ]
  }).sort((a, b) => b.neededAnnual - a.neededAnnual)

  const mines = getSubsidiaries(state).flatMap(({ id, company: mine }): MineView[] => {
    if (!mine.mine) return []
    const [supply] = getSupplies(company, mine)
    return [
      {
        id,
        name: mine.name,
        typeName: MINES_BY_ID.get(mine.mine.typeId)?.name ?? 'Mine',
        materialName: getGoodName(mine.lines[0]?.goodId ?? ''),
        profitAnnual: getResults(state, mine).profitAnnual,
        yearsLeft: getYearsLeft(mine),
        covers: supply && supply.neededAnnual > 0 ? supply.deliveredAnnual / supply.neededAnnual : null,
      },
    ]
  })

  return {
    cash,
    contractDays: CONTRACT_DAYS,
    signsAlone: limit !== null,
    limit: {
      label: 'At most this much of the normal price',
      value: limit ?? USUAL_CONTRACT_LIMIT,
      unit: 'percent',
      ...CONTRACT_LIMITS,
      step: 1,
    },
    contractsSaved: company.contractsSaved ?? 0,
    materials,
    mines,
    types: onlyOn('mine', MINES).map((type) => {
      const claim = claims.find(({ typeId }) => typeId === type.id)
      const cost = getMineCost(state, type)
      const isGranted = claim !== undefined && claim.permitTick <= state.tick
      return {
        type,
        materialName: getGoodName(type.goodId),
        cost,
        profitAnnual: type.revenueAnnual * type.netMargin,
        isNeeded: getNeededAnnual(company, type.goodId) > 0,
        status: claim ? (isGranted ? 'granted' : 'waiting') : 'none',
        claimId: claim?.id ?? null,
        daysLeft: claim ? getDays(claim.permitTick - state.tick) : 0,
        canApply: !claim && cash >= type.permitFee,
        canOpen: isGranted && cash >= cost,
      }
    }),
  }
}
