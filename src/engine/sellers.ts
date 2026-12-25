import {
  BANKRUPTCY_LOSS_DAYS,
  DAYS_PER_YEAR,
  DEAL_ERROR,
  DEAL_GREED,
  DEAL_HURDLE,
  DEAL_KEEP_DAYS,
  DESK_HORIZON_DAYS,
  EARLY_ERROR,
  EARLY_HORIZON_YEARS,
  EARLY_ROOM,
  LARGE_DISCOUNT,
  PRIVATE_DISCOUNT,
} from '../data/config'
import { STOCKS } from '../data/assets'
import type { CompanyId, DealKind, GameState, StaffMember, StockDefinition } from '../types/game'
import { hasAbility } from './abilities'
import { getReserves, getStockCompany } from './company'
import { getOpeningChance } from './deals'
import type { Leanings, Option } from './decision'
import { canGoPublic } from './founding'
import { getDemand, getPace } from './growth'
import { getMarket } from './listings'
import { getControl } from './ownership'
import { lookAhead } from './scouting'
import type { Outlook } from './signals'
import { getHype } from './signals'
import { getAskedPrice } from './stakes'

/**
 * Who sells for less than the usual price, and why. Every reason is a fact about the stock or
 * the company at that moment. A new one is one more entry in `SELLERS`, and it can go at any time.
 */

interface Seller {
  id: string
  /** Why they sell, for the player. */
  text: string
  /** How wild it is to buy from them, from -1 to 1. */
  leans: Leanings
  /** For stocks: how far below the price they sell. 0 if there is no such seller now. Missing: for companies without a stock. */
  read?: (state: GameState, def: StockDefinition) => number
}

export const SELLERS: readonly Seller[] = [
  { id: 'large', text: 'Has too many shares to sell them one by one', leans: { bold: -0.5 }, read: () => LARGE_DISCOUNT },
  {
    id: 'fallen',
    text: 'Lost a lot with this stock and needs cash now',
    leans: { bold: 0.5 },
    read: (state, def) => {
      const fall = -getHype(state, def)
      return fall > 0.05 ? LARGE_DISCOUNT + Math.min(0.12, 0.25 * fall) : 0
    },
  },
  {
    id: 'losing',
    text: 'Wants out, because the company loses money',
    leans: { bold: 1 },
    read: (state, def) => {
      const lost = 1 - getReserves(getStockCompany(state, def))
      return lost > 0 ? 0.08 + 0.3 * lost : 0
    },
  },
  { id: 'founder', text: 'Owns a part of a company that is not on the stock market yet', leans: {} },
]

export const getSeller = (id: string): Seller | undefined => SELLERS.find((seller) => seller.id === id)

export interface Offer {
  kind: DealKind
  subjectId: string
  name: string
  sellerId: string
  discount: number
}

/** The offer for a stock now: from whoever sells for the least. */
export function getBlockOffer(state: GameState, def: StockDefinition): Offer {
  const offers = SELLERS.flatMap(({ id, read }) => (read ? [{ sellerId: id, discount: read(state, def) }] : []))
  const best = offers.reduce((most, offer) => (offer.discount > most.discount ? offer : most))
  return { kind: 'block', subjectId: def.id, name: def.name, ...best }
}

/**
 * What a block is really worth to the firm, as a share of its price: the discount and what
 * the price will do until it may be sold. A large discount looks good to everybody, and the
 * reason for it is easy to overlook.
 */
export function weighBlock<T>(choice: T, { sellerId, discount }: Pick<Offer, 'sellerId' | 'discount'>, haggled: number, { expected }: Outlook, costs: number): Option<T> {
  return {
    choice,
    value: discount + haggled + expected * Math.min(1, DEAL_KEEP_DAYS / DESK_HORIZON_DAYS) - costs - DEAL_HURDLE,
    scale: DEAL_ERROR,
    temptation: DEAL_GREED * Math.max(0, discount - LARGE_DISCOUNT),
    leans: getSeller(sellerId)?.leans,
  }
}

// Companies without a stock ---------------------------------------------------------------

/** Whether the stock market has room for one more company than usual. */
export const hasRoomForMore = (state: GameState): boolean => getMarket(state).stocks.length < STOCKS.length + EARLY_ROOM

/** Companies that are good enough for the stock market, and are not there yet. */
export const getEarlyCandidates = (state: GameState): CompanyId[] =>
  hasRoomForMore(state)
    ? Object.entries(state.companies)
        .filter(([id, company]) => getControl(state.companies, id) === 'other' && canGoPublic(state, id, company))
        .map(([id]) => id)
    : []

/** What the owners want for all of it, before any discount. 0 if nobody can say. */
export function getEarlyPrice(state: GameState, companyId: CompanyId, readDemand = getDemand(state)): number {
  const company = state.companies[companyId]
  return company ? Math.max(0, getAskedPrice(state, company, getPace(company, readDemand(company, companyId)).pace)) : 0
}

/** The same for a part of a company: what it will be worth, and more if it gets to the stock market by then. */
export function weighEarly<T>(state: GameState, dealmaker: StaffMember, choice: T, companyId: CompanyId, discount: number, readDemand = getDemand(state)): Option<T> {
  const company = state.companies[companyId]
  const asked = getEarlyPrice(state, companyId, readDemand)
  if (!company || !(asked > 0) || company.lossDays >= BANKRUPTCY_LOSS_DAYS) return { choice, value: -1, scale: EARLY_ERROR }
  const listed = 1 - (1 - getOpeningChance(dealmaker)) ** (EARLY_HORIZON_YEARS * DAYS_PER_YEAR)
  const later = lookAhead(state, companyId, company, readDemand, EARLY_HORIZON_YEARS)
  const worth = later * (1 + listed * (1 / PRIVATE_DISCOUNT - 1))
  return {
    choice,
    value: worth / (asked * (1 - discount)) - 1 - DEAL_HURDLE,
    scale: EARLY_ERROR,
    temptation: Math.max(0, getPace(company, readDemand(company, companyId)).pace),
  }
}

/** What the owners take off for somebody with an invitation. */
export const hasInvitation = (dealmaker: StaffMember): boolean => hasAbility(dealmaker, 'invitation')
