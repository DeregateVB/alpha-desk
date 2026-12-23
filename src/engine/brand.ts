import {
  BRAND_PRICE,
  BRAND_STRENGTH,
  MARKETING_SHARE,
  REPUTATION_STRENGTH,
  REPUTATION_WORD,
  USUAL_BRAND,
} from '../data/config'
import { GOODS_BY_ID } from '../data/goods'
import type { BrandState, CompanyState } from '../types/game'
import { getMainGood } from './goods'

/**
 * How well liked a company is. Whoever sells to people has a brand, which wins
 * customers, allows higher prices and can be pushed by marketing. A supplier has a
 * reputation, which only follows from its work. Each moves slowly toward what the
 * company deserves, by `brandStage.ts`, and a scandal takes a part of it at once.
 */

interface BrandKind {
  /** What a full level wins, as a log of sales, and as a share of the profit margin. */
  strength: number
  price: number
  /** How much a good level speeds up word of mouth, see `getWordSpeed`. */
  word: number
  /** Marketing does something, and the owner decides how much there is. */
  marketing: boolean
}

export const BRAND_KINDS = {
  brand: { strength: BRAND_STRENGTH, price: BRAND_PRICE, word: 0, marketing: true },
  reputation: { strength: REPUTATION_STRENGTH, price: 0, word: REPUTATION_WORD, marketing: false },
} satisfies Record<string, BrandKind>

export type BrandKindId = keyof typeof BRAND_KINDS

export function getBrandKind(company: CompanyState): BrandKindId {
  const goodId = getMainGood(company)
  return goodId && GOODS_BY_ID.get(goodId)?.endProduct ? 'brand' : 'reputation'
}

export const createBrand = (level = USUAL_BRAND): BrandState => ({
  level,
  usual: USUAL_BRAND,
  effort: 1,
})

const USUAL = createBrand()

/** A company without one counts as usual. */
export const getBrand = ({ brand }: CompanyState): BrandState => brand ?? USUAL

export const limitLevel = (level: number): number => Math.min(100, Math.max(1, level))

export const changeBrand = (company: CompanyState, mult: number): CompanyState => {
  if (mult === 1) return company
  const brand = getBrand(company)
  return { ...company, brand: { ...brand, level: limitLevel(brand.level * mult) } }
}

// What it brings --------------------------------------------------------------------------

/** What makes customers prefer the company, as a log. Rivals are compared in `growth.ts`. */
export const getBrandStrength = (company: CompanyState): number =>
  (BRAND_KINDS[getBrandKind(company)].strength * (getBrand(company).level - USUAL_BRAND)) / 100

/**
 * How fast customers tell each other about the company. 1 = usual. Few companies buy from
 * suppliers and they all know each other, so there a good or bad name counts.
 */
export const getWordSpeed = (company: CompanyState): number =>
  1 + (BRAND_KINDS[getBrandKind(company)].word * (getBrand(company).level - USUAL_BRAND)) / USUAL_BRAND

/**
 * What it can ask above the usual price, or below 0 what it has to give up. It is
 * compared with rivals, so what one brand earns more, others earn less.
 */
export function getBrandPremium(company: CompanyState): number {
  const { level, usual } = getBrand(company)
  const { price } = BRAND_KINDS[getBrandKind(company)]
  return (price * Math.max(0, company.netMargin) * (level - usual)) / 100
}

/** Usual marketing per year. It is part of the normal costs, so only a difference counts. */
export const getUsualMarketing = (company: CompanyState): number =>
  BRAND_KINDS[getBrandKind(company)].marketing
    ? MARKETING_SHARE * Math.max(0, company.netMargin) * company.revenueAnnual
    : 0

export const getExtraMarketing = (company: CompanyState): number =>
  (getBrand(company).effort - 1) * getUsualMarketing(company)
