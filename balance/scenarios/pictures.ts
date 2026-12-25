import { MAX_STAFF_LEVEL, TICK_DT } from '../../src/data/config'
import { EYE_LEVELS } from '../../src/data/eyes'
import { FIRM_ID, setAccount } from '../../src/engine/accounts'
import { assignStaff } from '../../src/engine/actions'
import { getAllEyeCosts } from '../../src/engine/eyes'
import type { GameState } from '../../src/types/game'
import { beats } from '../checks'
import { returnPerYear, worstFall } from '../measures'
import { createGame, createTestPerson, unwrap, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const CASH = 300_000
/** Several of them, because the luck of a single one hides what pictures bring. */
const TRADERS = 6
const SKILLS = [10, 40, 95]
/** Each source, and an industry that it shows. */
const PLACES = [
  { source: 'shops', sector: 'Consumer' },
  { source: 'harbours', sector: 'Materials' },
] as const

/** Pictures cost the same for everyone, so they are free here, and the table shows what they are worth. */
const freePictures = (state: GameState): GameState => {
  const firm = state.accounts[FIRM_ID]
  return firm ? setAccount(state, { ...firm, cash: firm.cash + (getAllEyeCosts(state) * TICK_DT) / 60 }) : state
}

const PICTURES = [
  { id: 'none', label: 'no pictures', level: 0 },
  { id: 'first', label: 'first level', level: 1 },
  { id: 'best', label: 'best level', level: EYE_LEVELS.length },
] as const

const groups = PLACES.flatMap(({ source, sector }) =>
  SKILLS.map((skill) =>
    PICTURES.map(({ id, label, level }): Variant => ({
      id: `${source}-${skill}-${id}`,
      label: `${sector}, skill ${skill}, ${label}`,
      create: (seed) => {
        const people = Array.from({ length: TRADERS }, (_, i) => ({
          ...createTestPerson('trader', skill),
          id: `trader-${i}`,
          name: `Trader ${i}`,
          level: MAX_STAFF_LEVEL,
          mandate: { budgetShare: 1 / TRADERS },
        }))
        const state = people.reduce(
          (next, { id: traderId }) => unwrap(assignStaff(next, traderId, { scope: 'sector', sector })),
          withStaff(createGame(seed, CASH), ...people),
        )
        if (level === 0) return state
        const record = { trades: 0, good: 0, money: 0, paid: 0 }
        return { ...state, eyes: { [source]: { level, fields: [{ sector, sinceTick: -Infinity }], record } } }
      },
      world: freePictures,
    })),
  ),
)

export const pictures: Scenario = {
  id: 'pictures',
  question: 'Are pictures from above worth something, and more for whoever can read them?',
  setup: 'Six traders without a wage and $300,000 who work on one industry. The pictures are free, to see what they bring.',
  years: 2,
  games: 8,
  variants: groups.flat(),
  measures: [returnPerYear, worstFall],
  // A beginner may lose by them, because they believe what a picture looks like.
  checks: groups.flatMap(([none, first, best], i) =>
    none && first && best && i % SKILLS.length > 0
      ? [
          beats(first, none, returnPerYear, 0, `${first.label}: better than none`),
          beats(best, none, returnPerYear, 0, `${best.label}: better than none`),
        ]
      : [],
  ),
}
