import type { GoodDefinition, GoodId } from '../types/game'

/**
 * Everything that companies make, sell and need. The inputs of a good are its
 * recipe: they say what its costs are spent on, so a price change spreads to
 * whatever is made from it. Shares are of all costs. What they leave open is
 * spent on things whose price never changes.
 *
 * Append to add a good. To remove one, take it out here, out of the recipes and
 * out of the stocks that make it. Saves that still name it load fine.
 */
export const GOODS: readonly GoodDefinition[] = [
  // The start of every chain.
  { id: 'labor', name: 'Wages', inputs: [], passOn: 0, delayDays: 60, volatility: 0 },
  {
    id: 'oil',
    name: 'Oil and gas',
    sector: 'Energy',
    raw: true,
    inputs: [
      { goodId: 'labor', share: 0.3 },
      { goodId: 'machines', share: 0.25 },
      { goodId: 'transport', share: 0.15 },
    ],
    passOn: 0.4,
    delayDays: 8,
    volatility: 0.5,
  },
  {
    id: 'ore',
    name: 'Ore',
    sector: 'Materials',
    raw: true,
    inputs: [
      { goodId: 'labor', share: 0.3 },
      { goodId: 'power', share: 0.2 },
      { goodId: 'machines', share: 0.2 },
      { goodId: 'transport', share: 0.15 },
    ],
    passOn: 0.4,
    delayDays: 10,
    volatility: 0.35,
  },
  {
    id: 'crops',
    name: 'Crops',
    sector: 'Consumer',
    raw: true,
    inputs: [
      { goodId: 'labor', share: 0.3 },
      { goodId: 'oil', share: 0.15 },
      { goodId: 'chemicals', share: 0.15 },
      { goodId: 'transport', share: 0.1 },
    ],
    passOn: 0.5,
    delayDays: 15,
    volatility: 0.35,
  },
  {
    id: 'timber',
    name: 'Timber',
    sector: 'Materials',
    raw: true,
    inputs: [
      { goodId: 'labor', share: 0.4 },
      { goodId: 'transport', share: 0.2 },
      { goodId: 'oil', share: 0.1 },
    ],
    passOn: 0.5,
    delayDays: 15,
    volatility: 0.25,
  },

  // What nearly everyone needs.
  {
    id: 'power',
    name: 'Power',
    sector: 'Utilities',
    inputs: [
      { goodId: 'oil', share: 0.5 },
      { goodId: 'labor', share: 0.2 },
      { goodId: 'machines', share: 0.15 },
    ],
    passOn: 0.8,
    delayDays: 5,
    volatility: 0,
  },
  {
    id: 'transport',
    name: 'Transport',
    sector: 'Industrials',
    inputs: [
      { goodId: 'oil', share: 0.35 },
      { goodId: 'labor', share: 0.4 },
      { goodId: 'machines', share: 0.1 },
    ],
    passOn: 0.8,
    delayDays: 8,
    volatility: 0,
  },

  // Materials and parts.
  {
    id: 'metals',
    name: 'Metals',
    sector: 'Materials',
    inputs: [
      { goodId: 'ore', share: 0.4, key: true },
      { goodId: 'power', share: 0.25 },
      { goodId: 'labor', share: 0.15 },
      { goodId: 'transport', share: 0.1 },
    ],
    passOn: 0.8,
    delayDays: 12,
    volatility: 0,
  },
  {
    id: 'chemicals',
    name: 'Chemicals',
    sector: 'Materials',
    inputs: [
      { goodId: 'oil', share: 0.4, key: true },
      { goodId: 'power', share: 0.15 },
      { goodId: 'labor', share: 0.2 },
      { goodId: 'transport', share: 0.1 },
    ],
    passOn: 0.8,
    delayDays: 12,
    volatility: 0,
  },
  {
    id: 'paper',
    name: 'Wood and paper',
    sector: 'Materials',
    inputs: [
      { goodId: 'timber', share: 0.4, key: true },
      { goodId: 'power', share: 0.15 },
      { goodId: 'labor', share: 0.2 },
      { goodId: 'transport', share: 0.15 },
    ],
    passOn: 0.8,
    delayDays: 12,
    volatility: 0,
  },
  {
    id: 'chips',
    name: 'Computer chips',
    sector: 'Technology',
    inputs: [
      { goodId: 'metals', share: 0.15, key: true },
      { goodId: 'chemicals', share: 0.15, key: true },
      { goodId: 'power', share: 0.15 },
      { goodId: 'machines', share: 0.2, key: true },
      { goodId: 'labor', share: 0.3 },
    ],
    passOn: 0.8,
    delayDays: 20,
    volatility: 0,
  },

  // End products.
  {
    id: 'machines',
    name: 'Machines',
    sector: 'Industrials',
    inputs: [
      { goodId: 'metals', share: 0.35, key: true },
      { goodId: 'electronics', share: 0.1, key: true },
      { goodId: 'labor', share: 0.35 },
      { goodId: 'power', share: 0.05 },
      { goodId: 'transport', share: 0.05 },
    ],
    passOn: 0.8,
    delayDays: 25,
    volatility: 0,
  },
  {
    id: 'electronics',
    name: 'Electronics',
    sector: 'Technology',
    endProduct: true,
    inputs: [
      { goodId: 'chips', share: 0.35, key: true },
      { goodId: 'metals', share: 0.1, key: true },
      { goodId: 'labor', share: 0.3 },
      { goodId: 'power', share: 0.05 },
      { goodId: 'transport', share: 0.05 },
    ],
    passOn: 0.8,
    delayDays: 20,
    volatility: 0,
  },
  {
    id: 'car-parts',
    name: 'Car parts',
    sector: 'Industrials',
    inputs: [
      { goodId: 'metals', share: 0.35, key: true },
      { goodId: 'electronics', share: 0.1, key: true },
      { goodId: 'labor', share: 0.3 },
      { goodId: 'power', share: 0.08 },
      { goodId: 'transport', share: 0.07 },
    ],
    passOn: 0.8,
    delayDays: 20,
    volatility: 0,
  },
  {
    id: 'cars',
    name: 'Cars',
    sector: 'Consumer',
    endProduct: true,
    inputs: [
      { goodId: 'car-parts', share: 0.5, key: true },
      { goodId: 'electronics', share: 0.08, key: true },
      { goodId: 'labor', share: 0.22 },
      { goodId: 'power', share: 0.04 },
      { goodId: 'transport', share: 0.06 },
    ],
    passOn: 0.8,
    delayDays: 25,
    volatility: 0,
  },
  {
    id: 'medicine',
    name: 'Medicine',
    sector: 'Healthcare',
    endProduct: true,
    inputs: [
      { goodId: 'chemicals', share: 0.2, key: true },
      { goodId: 'labor', share: 0.55 },
      { goodId: 'power', share: 0.03 },
      { goodId: 'transport', share: 0.02 },
    ],
    passOn: 0.8,
    delayDays: 30,
    volatility: 0,
  },
  {
    id: 'food',
    name: 'Food and drinks',
    sector: 'Consumer',
    endProduct: true,
    inputs: [
      { goodId: 'crops', share: 0.35, key: true },
      { goodId: 'labor', share: 0.3 },
      { goodId: 'power', share: 0.08 },
      { goodId: 'transport', share: 0.12 },
      { goodId: 'paper', share: 0.05 },
    ],
    passOn: 0.85,
    delayDays: 15,
    volatility: 0,
  },
  {
    id: 'clothing',
    name: 'Clothing',
    sector: 'Consumer',
    endProduct: true,
    inputs: [
      { goodId: 'crops', share: 0.2, key: true },
      { goodId: 'chemicals', share: 0.1, key: true },
      { goodId: 'labor', share: 0.45 },
      { goodId: 'transport', share: 0.1 },
    ],
    passOn: 0.8,
    delayDays: 25,
    volatility: 0,
  },

  // Services.
  {
    id: 'retail',
    name: 'Shops',
    sector: 'Consumer',
    endProduct: true,
    inputs: [
      { goodId: 'food', share: 0.2 },
      { goodId: 'clothing', share: 0.15 },
      { goodId: 'electronics', share: 0.1 },
      { goodId: 'labor', share: 0.3 },
      { goodId: 'transport', share: 0.1 },
    ],
    passOn: 0.9,
    delayDays: 10,
    volatility: 0,
  },
  {
    id: 'care',
    name: 'Medical care',
    sector: 'Healthcare',
    endProduct: true,
    inputs: [
      { goodId: 'labor', share: 0.65 },
      { goodId: 'medicine', share: 0.15, key: true },
      { goodId: 'machines', share: 0.05, key: true },
      { goodId: 'power', share: 0.03 },
    ],
    passOn: 0.9,
    delayDays: 30,
    volatility: 0,
  },
  {
    id: 'software',
    name: 'Software',
    sector: 'Technology',
    endProduct: true,
    inputs: [
      { goodId: 'labor', share: 0.8 },
      { goodId: 'electronics', share: 0.05 },
      { goodId: 'power', share: 0.03 },
    ],
    passOn: 0.8,
    delayDays: 30,
    volatility: 0,
  },
  {
    id: 'telecom',
    name: 'Networks',
    sector: 'Communication',
    endProduct: true,
    inputs: [
      { goodId: 'labor', share: 0.4 },
      { goodId: 'electronics', share: 0.2, key: true },
      { goodId: 'power', share: 0.08 },
    ],
    passOn: 0.8,
    delayDays: 30,
    volatility: 0,
  },
  {
    id: 'media',
    name: 'Media',
    sector: 'Communication',
    endProduct: true,
    inputs: [
      { goodId: 'labor', share: 0.7 },
      { goodId: 'software', share: 0.05 },
      { goodId: 'power', share: 0.02 },
    ],
    passOn: 0.8,
    delayDays: 30,
    volatility: 0,
  },
  {
    id: 'finance',
    name: 'Financial services',
    sector: 'Finance',
    endProduct: true,
    inputs: [
      { goodId: 'labor', share: 0.7 },
      { goodId: 'software', share: 0.1 },
    ],
    passOn: 0.8,
    delayDays: 30,
    volatility: 0,
  },
  {
    id: 'property',
    name: 'Buildings',
    sector: 'Real Estate',
    endProduct: true,
    inputs: [
      { goodId: 'labor', share: 0.25 },
      { goodId: 'power', share: 0.1 },
      { goodId: 'metals', share: 0.05 },
      { goodId: 'paper', share: 0.05 },
    ],
    passOn: 0.8,
    delayDays: 40,
    volatility: 0,
  },
]

export const GOODS_BY_ID: ReadonlyMap<GoodId, GoodDefinition> = new Map(
  GOODS.map((good) => [good.id, good]),
)

/** What workers are paid from. The workforce of a company replaces this input. */
export const LABOR_ID: GoodId = 'labor'

/** What shipping is paid from. The contracts of a factory replace this input. */
export const TRANSPORT_ID: GoodId = 'transport'
