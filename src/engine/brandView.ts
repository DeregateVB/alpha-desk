import { MARKETING_EFFORTS } from '../data/config'
import type { CompanyState, GameState } from '../types/game'
import {
  BRAND_KINDS,
  getBrand,
  getBrandKind,
  getBrandPremium,
  getUsualMarketing,
  getWordSpeed,
  type BrandKindId,
} from './brand'
import { BRAND_SOURCES, getDeservedBrand } from './brandStage'

export interface BrandView {
  kind: BrandKindId
  /** From 1 to 100. */
  level: number
  /** Average of those who make the same. */
  usual: number
  /** Where the level is heading. */
  deserved: number
  /** What it adds to the price. 0.02 = 2% more. Null for a supplier. */
  premium: number | null
  /** How much faster word gets around. 0.1 = 10%. Null for an end product. */
  word: number | null
  /** What counts, in points above or below the usual level. */
  reasons: { id: string; label: string; points: number }[]
  /** Null for a supplier. `annual` is what it costs on top of the usual amount. */
  marketing: { effort: number; options: { effort: number; annual: number }[] } | null
}

export function getBrandView({ goods }: GameState, company: CompanyState): BrandView {
  const kind = getBrandKind(company)
  const { level, usual, effort } = getBrand(company)
  const { marketing, price, word } = BRAND_KINDS[kind]
  return {
    kind,
    level,
    usual,
    deserved: getDeservedBrand(company, goods),
    premium: price > 0 ? getBrandPremium(company) : null,
    word: word > 0 ? getWordSpeed(company) - 1 : null,
    reasons: Object.entries(BRAND_SOURCES)
      .filter(([id]) => marketing || id !== 'marketing')
      .map(([id, { label, read }]) => ({ id, label, points: read(company, goods) })),
    marketing: marketing
      ? {
          effort,
          options: MARKETING_EFFORTS.map((option) => ({
            effort: option,
            annual: (option - 1) * getUsualMarketing(company),
          })),
        }
      : null,
  }
}
