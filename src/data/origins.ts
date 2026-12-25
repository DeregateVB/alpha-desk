import type { OriginDefinition } from '../types/game'

/**
 * How a company came to be. Each one changes how it starts, so its story is also a clue to
 * what will become of it. Append or delete one at any time: nothing else names them.
 * `{founder}` and `{other}` are filled in with a person and the other company.
 */
export const ORIGINS: readonly OriginDefinition[] = [
  {
    id: 'garage',
    headline: 'started from nothing',
    story: '{founder} started it from nothing, with a few friends and very little money.',
    clue: 'Nothing speaks for or against it.',
    weight: 5,
    starts: { fixedCosts: 0.9 },
  },
  {
    id: 'inventor',
    headline: 'built on an invention',
    story: '{founder} worked on one invention for years and then built a company around it.',
    clue: 'The product is ahead of others, but the person who runs it is no born leader.',
    weight: 2,
    starts: { talent: 0.5, skill: -10 },
  },
  {
    id: 'family',
    headline: 'an old family business',
    story: 'The family of {founder} has done this for generations. People here know the name.',
    clue: 'Well liked and careful. It seldom gets very large.',
    weight: 2,
    starts: { brand: 20, boldness: -0.3, rarity: 1.3 },
  },
  {
    id: 'big-plans',
    headline: 'rich investors want fast growth',
    story: 'Rich investors gave {founder} a lot of money, and want to see fast growth for it.',
    clue: 'It grows fast at first. Its costs are high, and too much growth breaks a company.',
    weight: 2,
    starts: { sales: 1.5, boldness: 0.4, fixedCosts: 1.3 },
  },
  {
    id: 'veterans',
    headline: 'founded by people from {other}',
    story: '{founder} worked at {other} until it went bankrupt, and took the best people along.',
    clue: 'They know the business, and have seen what growing too fast does.',
    weight: 5,
    needs: 'closed',
    starts: { skill: 12, talent: 0.25, boldness: -0.2 },
  },
  {
    id: 'lost-customers',
    headline: 'took over the customers of {other}',
    story: 'When {other} went bankrupt, its customers had nobody left. {founder} called them first.',
    clue: 'It starts with more sales than others.',
    weight: 4,
    needs: 'closed',
    starts: { sales: 2, brand: 10 },
  },
  {
    id: 'spin-off',
    headline: 'split off from {other}',
    story: '{other} gave up this part of its business. {founder} now runs it alone.',
    clue: 'It takes real sales and all of the know-how along, but also the costs of a large company.',
    weight: 3,
    needs: 'giant',
    starts: { brand: 15, fixedCosts: 1.2 },
  },
]

export const ORIGINS_BY_ID: ReadonlyMap<string, OriginDefinition> = new Map(
  ORIGINS.map((origin) => [origin.id, origin]),
)
