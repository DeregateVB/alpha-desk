import { SKILL_LINES } from '../../src/data/skillLines'
import { getPaths } from '../../src/engine/skillTree'
import type { TraitRarity } from '../../src/types/game'
import { beats } from '../checks'
import { returnPerYear, worstFall } from '../measures'
import { BRANCH_LEVEL, createGame, createTestPerson, withStaff } from '../setups'
import type { Check, Scenario, Variant } from '../types'

/** What a whole line may add per year. A rare one may be a reason to be happy. */
const MOST: Readonly<Record<TraitRarity, number>> = { flaw: 0, common: 0.05, uncommon: 0.065, rare: 0.08, epic: 0.12, legendary: 0.15, mythical: 0.2 }
/** Points in a line are missing elsewhere, but they must not make a person worse. */
const LEAST = -0.03

const createVariant = (id: string, label: string, perks: string[]): Variant => ({
  id,
  label,
  create: (seed) =>
    withStaff(createGame(seed, 100_000), {
      ...createTestPerson('trader', 45),
      level: BRANCH_LEVEL,
      salaryPerMinute: 150,
      perks,
    }),
})

const none = createVariant('none', 'Nothing learned', [])
const lines = SKILL_LINES.filter(({ roles }) => roles.includes('trader')).flatMap((line) =>
  getPaths(line).map((path, i) => {
    const way = path.find(({ choice }) => choice)
    const name = way ? `${line.name}, ${way.name.toLowerCase()}` : line.name
    return { name, line, variant: createVariant(`${line.id}-${i}`, name, path.map(({ id }) => id)) }
  }),
)

export const skillLines: Scenario = {
  id: 'skill-lines',
  question: 'Is the line that a trader finds at work nice to have, without deciding everything?',
  setup: 'One skilled trader with $100,000 and a wage, on the whole portfolio, who has learned one full line.',
  years: 3,
  games: 30,
  variants: [none, ...lines.map(({ variant }) => variant)],
  measures: [returnPerYear, worstFall],
  checks: lines.flatMap(({ name, line, variant }): Check[] => [
    beats(variant, none, returnPerYear, LEAST, `${name} (${line.rarity}) is not too bad`),
    beats(none, variant, returnPerYear, -MOST[line.rarity], `${name} (${line.rarity}) is not too good`),
  ]),
}
