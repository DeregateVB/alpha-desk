import type { StockListing } from '../types/game'

/**
 * What a company has in common with companies of other industries. A tag is only for comparing and
 * for finding relatives: nobody can be put to work on one, so `AssignmentScope` stays as it is.
 * Append freely. A tag that is deleted here is gone everywhere, and nothing is saved.
 */
export interface TagDefinition {
  id: string
  name: string
  /** For the player. */
  text: string
  /** Whoever makes one of these has it. */
  goods?: readonly string[]
  /** Whoever fits has it, whatever they make. */
  fits?: (listing: Pick<StockListing, 'sector' | 'dividendYield'>) => boolean
}

/** Most of a stock, so that a tag still says something. The first that fit count. */
export const MOST_TAGS = 2

export const TAGS: readonly TagDefinition[] = [
  { id: 'fab_foundry', name: 'Chips', text: 'Makes chips, or the machines for them.', goods: ['chips', 'memory', 'graphics', 'boards', 'chip-tools', 'power-chips'] },
  { id: 'grid_storage', name: 'Grid and storage', text: 'Makes, moves or stores power.', goods: ['power', 'grid-gear', 'batteries'] },
  { id: 'cold_chain', name: 'Food and freight', text: 'Food, and what carries and cools it.', goods: ['food', 'packaged-food', 'crops', 'warehousing', 'parcels', 'transport'] },
  { id: 'heavy_gear', name: 'Heavy machines', text: 'Builds large machines and vehicles.', goods: ['machines', 'car-parts', 'cars', 'aircraft', 'defence-systems'] },
  { id: 'data_center', name: 'Computers and data', text: 'Computers, and what runs on them.', goods: ['servers', 'software', 'telecom', 'workstations', 'laptops', 'office-pcs', 'gaming-pcs', 'screens', 'electronics'] },
  { id: 'life_science', name: 'Medicine and labs', text: 'Medicine, care, and the tools of laboratories.', goods: ['medicine', 'care', 'gene-therapy', 'lab-tools'] },
  { id: 'raw_goods', name: 'Raw materials', text: 'Out of the ground, or the first step after it.', goods: ['oil', 'ore', 'metals', 'chemicals', 'timber', 'paper'] },
  { id: 'build_site', name: 'Building', text: 'Homes and halls, and what they are made of.', goods: ['property', 'concrete', 'beams', 'windows', 'wood-parts'] },
  { id: 'daily_brand', name: 'Everyday brands', text: 'People know the name and buy it again and again.', goods: ['household', 'clothing', 'retail', 'media'] },
  { id: 'rate_gear', name: 'Depends on interest', text: 'Lives on borrowed money, or lends it.', fits: ({ sector }) => sector === 'Finance' || sector === 'Real Estate' },
  { id: 'royalty_cash', name: 'Steady payer', text: 'Pays out a lot of what it earns.', fits: ({ dividendYield }) => dividendYield >= 0.035 },
]

export const TAGS_BY_ID: ReadonlyMap<string, TagDefinition> = new Map(TAGS.map((tag) => [tag.id, tag]))

/** What follows from its product and its dividends. A line of the stock list may say something else. */
export const getUsualTags = (listing: Pick<StockListing, 'product' | 'sector' | 'dividendYield'>): readonly string[] =>
  TAGS.filter(({ goods, fits }) => goods?.includes(listing.product) || fits?.(listing))
    .slice(0, MOST_TAGS)
    .map(({ id }) => id)
