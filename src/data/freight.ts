import type { FreightOffer } from '../types/game'

/**
 * What the shipping partner offers. A longer contract is cheaper, but its price stays
 * the same whatever happens to the price of transport. Append to add one, or delete
 * one at any time: contracts in a save keep their own price and end.
 */
export const FREIGHT_OFFERS: readonly FreightOffer[] = [
  { id: 'quarter', name: 'Quarter', days: 63, price: 0.95 },
  { id: 'year', name: 'Year', days: 252, price: 0.87 },
]
