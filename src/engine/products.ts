import type { CompanyState, GoodId, ProductLine } from '../types/game'
import { getNeed } from './goods'

/**
 * A company with several products. Its sales and customers are saved as one number for the
 * whole company, and each line has a share of both. This is the only place that turns
 * shares into dollars and back, so the rest never has to.
 */

export const getLineSales = ({ revenueAnnual }: CompanyState, { share }: ProductLine): number =>
  revenueAnnual * share

/** Before rivals and the state of the market count. */
export const getLineDemand = (
  { demandAnnual }: CompanyState,
  { share, demandShare = share }: ProductLine,
): number => demandAnnual * demandShare

export const findLine = ({ lines }: CompanyState, goodId: GoodId): ProductLine | undefined =>
  lines.find((line) => line.goodId === goodId)

interface ProductFigures {
  line: ProductLine
  salesAnnual: number
  demandAnnual: number
}

const readProducts = (company: CompanyState): ProductFigures[] =>
  company.lines.map((line) => ({
    line,
    salesAnnual: getLineSales(company, line),
    demandAnnual: getLineDemand(company, line),
  }))

const getSum = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0)

/** What the products keep on average, by what is usual for each. */
const getUsualMargin = (lines: readonly ProductLine[], fallback: number): number =>
  getSum(lines.map(({ share, netMargin = fallback }) => share * netMargin))

/**
 * The company with these products and figures. Its margin moves with the mix. Whatever else
 * changed the margin before, such as an event, stays.
 */
function writeProducts(company: CompanyState, products: readonly ProductFigures[]): CompanyState {
  const revenueAnnual = getSum(products.map(({ salesAnnual }) => salesAnnual))
  const demandAnnual = getSum(products.map((product) => product.demandAnnual))
  if (!(revenueAnnual > 0) || !(demandAnnual > 0)) return company
  const isSingle = products.length === 1
  const lines = products.map(({ line, ...figures }): ProductLine => {
    const { demandShare: _before, ...rest } = line
    const share = isSingle ? 1 : figures.salesAnnual / revenueAnnual
    return isSingle ? { ...rest, share } : { ...rest, share, demandShare: figures.demandAnnual / demandAnnual }
  })
  const { netMargin } = company
  return {
    ...company,
    lines,
    revenueAnnual,
    demandAnnual,
    netMargin: netMargin + getUsualMargin(lines, netMargin) - getUsualMargin(company.lines, netMargin),
  }
}

/** More sales and customers for one product. `line` is only used if the company does not make it yet. */
export function addSales(
  company: CompanyState,
  line: ProductLine,
  salesAnnual: number,
  demandAnnual: number,
): CompanyState {
  const products = readProducts(company)
  if (!findLine(company, line.goodId)) products.push({ line, salesAnnual: 0, demandAnnual: 0 })
  return writeProducts(
    company,
    products.map((product) =>
      product.line.goodId === line.goodId
        ? {
            line: product.line,
            salesAnnual: product.salesAnnual + salesAnnual,
            demandAnnual: product.demandAnnual + demandAnnual,
          }
        : product,
    ),
  )
}

/** More customers for some products, as factors by good. */
export function multiplyDemand(
  company: CompanyState,
  getMult: (line: ProductLine) => number,
): CompanyState {
  const [only, ...others] = company.lines
  if (!only) return company
  if (others.length === 0) return { ...company, demandAnnual: company.demandAnnual * getMult(only) }
  return writeProducts(
    company,
    readProducts(company).map((product) => ({
      ...product,
      demandAnnual: product.demandAnnual * getMult(product.line),
    })),
  )
}

/** Without the products that nobody makes any more. Their customers go elsewhere. */
export function keepProducts(company: CompanyState, isMade: (goodId: GoodId) => boolean): CompanyState {
  const kept = readProducts(company).filter(({ line }) => isMade(line.goodId))
  return kept.length === 0 || kept.length === company.lines.length ? company : writeProducts(company, kept)
}

/**
 * How the sales of a company split up once it has caught up with what customers want. The
 * total grows by itself in `growth.ts`, so this only moves a `part` of the way between products.
 */
export function shiftSales(
  company: CompanyState,
  demands: readonly number[],
  part: number,
): CompanyState {
  const wanted = getSum(demands)
  if (company.lines.length < 2 || !(wanted > 0)) return company
  return writeProducts(
    company,
    readProducts(company).map((product, index) => {
      const target = ((demands[index] ?? 0) / wanted) * company.revenueAnnual
      return { ...product, salesAnnual: product.salesAnnual + (target - product.salesAnnual) * part }
    }),
  )
}

/** A product that the company starts to make. It buys where the company buys already. */
export function createLine(
  { lines }: CompanyState,
  goodId: GoodId,
  netMargin: number,
  level: number,
): ProductLine {
  const known = lines.flatMap(({ suppliers }) => Object.entries(suppliers))
  return {
    goodId,
    share: 0,
    netMargin,
    quality: level,
    technology: level,
    suppliers: Object.fromEntries(known.filter(([inputId]) => getNeed(goodId, inputId) > 0)),
  }
}
