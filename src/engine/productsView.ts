import { GOODS_BY_ID } from '../data/goods'
import type { GameState, GoodId, ProductBranch, StrengthId } from '../types/game'
import { viewProduct, type QualityView } from './companyPage'
import { getBranches, getIndustry, getLinesShare, getMainCompany, getSiteBranch } from './factory'
import { getGoodPrice } from './goods'
import { getMarket } from './listings'
import { findLine, getLineSales } from './products'
import { getShortage } from './productMarkets'

/** What the player's company could make, and how each of these markets looks now. Only reads. */

export type Buyers = 'waiting' | 'enough' | 'few'

export interface BranchView {
  product: ProductBranch
  /** Who buys it. */
  buyers: string
  /** Compared with what is on sale. */
  demand: Buyers
  /** 0.1 = 10% more buyers than goods. */
  shortage: number
  /** 1 = normal. */
  price: number
  /** What counts more than usual with these buyers, the most important first. */
  wins: string[]
  /** All other companies that make it. */
  rivals: number
  /** The largest one with a stock. */
  leader: { id: string; name: string } | null
  /** Null while the company does not make it. */
  own: {
    salesAnnual: number
    /** Of all sales of the company. */
    share: number
    /** Of its orders that the lines can fill. */
    linesShare: number
    quality: QualityView
  } | null
  /** Finished lines and those being built. */
  lines: number
  building: number
}

/** How a shortage has to look before anyone would call it one. */
const CLEAR_SHORTAGE = 0.08

export const getBuyers = (shortage: number): Buyers =>
  shortage > CLEAR_SHORTAGE ? 'waiting' : shortage < -CLEAR_SHORTAGE ? 'few' : 'enough'

const STRENGTH_LABELS: Readonly<Record<StrengthId, string>> = {
  quality: 'quality',
  leader: 'a good leader',
  sales: 'bold sales',
  trust: 'keeping your word',
  brand: 'a strong brand',
  stock: 'a sought-after stock',
}

const getWins = (goodId: GoodId): string[] =>
  Object.entries(GOODS_BY_ID.get(goodId)?.market?.wins ?? {})
    .filter(([, weight]) => weight > 1)
    .sort(([, a], [, b]) => b - a)
    .map(([id]) => STRENGTH_LABELS[id as StrengthId])

/** Empty in an industry with only one product, where there is nothing to choose. */
export function getBranchViews(state: GameState): BranchView[] {
  const main = getMainCompany(state)
  const branches = main ? getBranches(getIndustry(main.factory)) : []
  if (!main || branches.length < 2) return []
  const { company, factory } = main
  const makers = countMakers(state, main.id)
  return branches.map((product) => {
    const { goodId } = product
    const line = findLine(company, goodId)
    const shortage = getShortage(state.goods, goodId)
    const sites = factory.sites.filter((site) => getSiteBranch(factory, site).goodId === goodId)
    return {
      product,
      buyers: GOODS_BY_ID.get(goodId)?.market?.buyers ?? '',
      demand: getBuyers(shortage),
      shortage: Math.expm1(shortage),
      price: getGoodPrice(state, goodId),
      wins: getWins(goodId),
      rivals: makers.get(goodId)?.count ?? 0,
      leader: makers.get(goodId)?.leader ?? null,
      own: line
        ? {
            salesAnnual: getLineSales(company, line),
            share: line.share,
            linesShare: getLinesShare(company, factory, line),
            quality: viewProduct(state, line),
          }
        : null,
      lines: sites.reduce((sum, { lines }) => sum + lines, 0),
      building: sites.reduce((sum, { building }) => sum + building.length, 0),
    }
  })
}

interface Makers {
  count: number
  leader: { id: string; name: string } | null
  leaderSales: number
}

/** Looks at every company once. */
function countMakers(state: GameState, ownId: string): Map<GoodId, Makers> {
  const { byId } = getMarket(state)
  const makers = new Map<GoodId, Makers>()
  for (const [id, company] of Object.entries(state.companies)) {
    if (id === ownId) continue
    for (const line of company.lines) {
      const known = makers.get(line.goodId) ?? { count: 0, leader: null, leaderSales: 0 }
      const sales = getLineSales(company, line)
      const leads = byId.has(id) && sales > known.leaderSales
      makers.set(line.goodId, {
        count: known.count + 1,
        leader: leads ? { id, name: company.name } : known.leader,
        leaderSales: leads ? sales : known.leaderSales,
      })
    }
  }
  return makers
}
