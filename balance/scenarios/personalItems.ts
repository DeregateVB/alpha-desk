import { CLOSE_TEAM_SIZE } from '../../src/data/config'
import { getPossibleItems } from '../../src/engine/items'
import type { PersonalItem, Rarity } from '../../src/types/game'
import { beats } from '../checks'
import { returnPerYear, worstFall } from '../measures'
import { BRANCH_LEVEL, createGame, createTestPerson, getWaysToLearn, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const ITEMS = getPossibleItems('trader')
/** An item is a small thing. More than this per year would make it a must. Rare ones may do more. */
const MOST_PER_YEAR: Readonly<Record<Rarity, number>> = {
  common: 0.05,
  uncommon: 0.05,
  rare: 0.05,
  epic: 0.08,
  legendary: 0.1,
  mythical: 0.12,
}

/** Who tries which items. The rarest take years to earn, so only a master of the trade has them. */
const OWNERS = [
  { id: 'skilled', label: 'skilled', skill: 45, level: 5, perks: [], has: ['common', 'uncommon', 'rare'] },
  {
    id: 'master',
    label: 'master',
    skill: 80,
    level: BRANCH_LEVEL,
    perks: getWaysToLearn('trader')[1]?.perks ?? [],
    has: ['epic', 'legendary', 'mythical'],
  },
]

/** People without a part in trading. In a small team hardly anyone burns out, and half of the items are about that. */
const COLLEAGUES = Array.from({ length: CLOSE_TEAM_SIZE - 1 }, (_, i) => {
  const id = `colleague-${i}`
  return { ...createTestPerson('hrManager', 1), id, name: id }
})

/** A real wage and the usual level of experience, so that every downside counts. */
const groups = OWNERS.map(({ id, label, skill, level, perks, has }) => {
  const createVariant = (item?: PersonalItem): Variant => ({
    id: `${id}-${item?.id ?? 'none'}`,
    label: `${item?.name ?? 'Nothing'}, ${label}`,
    create: (seed) =>
      withStaff(createGame(seed, 100_000), ...COLLEAGUES, {
        ...createTestPerson('trader', skill),
        level,
        salaryPerMinute: 150,
        perks: item ? [...perks, item.id] : perks,
        // All in the drawer already, so that nobody puts on a new one during the game.
        items: ITEMS.map((other) => other.id),
      }),
  })
  const own = ITEMS.filter(({ rarity }) => has.includes(rarity))
  return { none: createVariant(), own: own.map((item) => ({ item, variant: createVariant(item) })) }
})

export const personalItems: Scenario = {
  id: 'personal-items',
  question: 'Is every personal item of a trader a small thing, and never a must?',
  setup: 'One skilled trader, or a master for the rarest items, with $100,000, a wage and one item each, in a full team.',
  years: 3,
  games: 60,
  variants: groups.flatMap(({ none, own }) => [none, ...own.map(({ variant }) => variant)]),
  measures: [returnPerYear, worstFall],
  checks: groups.flatMap(({ none, own }) =>
    own.flatMap(({ item, variant }) => {
      const most = MOST_PER_YEAR[item.rarity]
      return [
        beats(variant, none, returnPerYear, -most, `${variant.label} does not ruin a trader`),
        beats(none, variant, returnPerYear, -most, `${variant.label} is no must`),
      ]
    }),
  ),
}
