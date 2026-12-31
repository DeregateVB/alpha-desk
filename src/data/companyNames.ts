/**
 * Parts of the names of companies that are founded during a game. Append freely, or
 * delete: companies keep the name they got. All names are made up.
 */
export const NAME_STARTS: readonly string[] = [
  'Alder', 'Amber', 'Arden', 'Birch', 'Bolt', 'Brim', 'Cedar', 'Clover', 'Copper', 'Crest',
  'Dover', 'Dune', 'Ember', 'Fern', 'Finch', 'Flint', 'Frost', 'Garnet', 'Glen', 'Granite',
  'Harbor', 'Hazel', 'Heron', 'Indigo', 'Ivory', 'Juniper', 'Keel', 'Kestrel', 'Lark', 'Linden',
  'Lunar', 'Maple', 'Marlow', 'Meadow', 'Merit', 'Mint', 'North', 'Oak', 'Onyx', 'Opal',
  'Orchard', 'Otter', 'Pebble', 'Pine', 'Prairie', 'Quill', 'Raven', 'Ridge', 'River', 'Rowan',
  'Saffron', 'Sage', 'Slate', 'Sparrow', 'Spruce', 'Summit', 'Swift', 'Tidal', 'Umber', 'Vale',
  'Velvet', 'Willow', 'Wren', 'Zephyr',
]

/** By sector. The names of a sector without an entry end with one of `other`. */
export const NAME_ENDS: Readonly<Record<string, readonly string[]>> & { other: readonly string[] } = {
  other: ['Works', 'Group', 'Partners', 'Company'],
  Technology: ['Labs', 'Systems', 'Logic', 'Digital', 'Circuits'],
  Energy: ['Energy', 'Fuels', 'Drilling', 'Petroleum'],
  Healthcare: ['Health', 'Medical', 'Care', 'Biotech'],
  Finance: ['Capital', 'Finance', 'Credit', 'Insurance'],
  Consumer: ['Goods', 'Brands', 'Trading', 'House'],
  Industrials: ['Industries', 'Machines', 'Engineering', 'Mechanics'],
  Materials: ['Materials', 'Mining', 'Minerals', 'Resources'],
  Utilities: ['Power', 'Utilities', 'Grid', 'Supply'],
  'Real Estate': ['Estates', 'Properties', 'Homes', 'Land'],
  Communication: ['Media', 'Networks', 'Telecom', 'Studios'],
  Semiconductors: ['Micro', 'Devices', 'Silicon', 'Tooling'],
  'Power Grid': ['Storage', 'Electric', 'Batteries', 'Transmission'],
  Logistics: ['Logistics', 'Freight', 'Depots', 'Couriers'],
  Biotech: ['Genetics', 'Bioworks', 'Therapeutics', 'Sciences'],
  Aerospace: ['Aviation', 'Aerospace', 'Avionics', 'Defence'],
  Staples: ['Foods', 'Pantry', 'Household', 'Provisions'],
}
