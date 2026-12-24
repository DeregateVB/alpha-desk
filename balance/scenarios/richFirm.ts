import { beats } from '../checks'
import { returnPerYear, worstFall, worth } from '../measures'
import { buyAndHold } from '../players'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const TEAM_SIZE = 6
const CASH = 1_000_000
/** People as they are when a firm hires them, after a day of play, and after many weeks. */
const TEAMS = [
  { id: 'new', label: 'new traders', level: 1, skill: 35 },
  { id: 'experienced', label: 'traders at level 20', level: 20, skill: 50 },
  { id: 'masters', label: 'traders at level 60', level: 60, skill: 85 },
]

const index: Variant = {
  id: 'index',
  label: 'Index fund',
  create: (seed) => createGame(seed, CASH),
  player: buyAndHold('adx'),
}

const teams = TEAMS.map(
  ({ id, label, level, skill }): Variant => ({
    id,
    label: `${TEAM_SIZE} ${label}`,
    create: (seed) =>
      withStaff(
        createGame(seed, CASH),
        ...Array.from({ length: TEAM_SIZE }, (_, i) => ({
          ...createTestPerson('trader', skill),
          id: `rich-${i}`,
          level,
          mandate: { budgetShare: 1 / TEAM_SIZE },
        })),
      ),
  }),
)
const [newcomers, experienced, masters] = teams

export const richFirm: Scenario = {
  id: 'rich-firm',
  question: 'What does a rich firm need to make its money work?',
  setup: `$${CASH.toLocaleString('en-US')}, and traders without a wage who invest only what they handle well.`,
  years: 4,
  games: 24,
  variants: [index, ...teams],
  measures: [worth, returnPerYear, worstFall],
  checks: [
    ...(experienced ? [beats(experienced, index, worth, 0, 'An experienced team beats the index fund')] : []),
    ...(newcomers && experienced ? [beats(experienced, newcomers, worth, 0, 'Experience pays off')] : []),
    ...(experienced && masters ? [beats(masters, experienced, worth, 0, 'So does becoming a master')] : []),
  ],
}
