import type { GameState } from '../../types/game'
import { FIRM_ID, getAccount, setAccount } from '../accounts'
import { createBriefing } from '../briefing'
import { isDevMode, withOfferedSpeed } from '../devMode'
import { getMainCompany } from '../factory'
import { followPlan } from '../skillTree'
import { grantLevels } from '../staff'
import type { ActionResult } from './shared'
import { fail, ok } from './shared'

/**
 * The gifts of the dev console. Each one marks the game as a test game, which is saved apart from
 * the real one. `actions.ts` does not pass these on, so that only the console can reach them.
 */

const NOT_DEV = 'Only in dev mode.'

const change = (state: GameState, gift: (state: GameState) => GameState): ActionResult =>
  isDevMode() ? ok({ ...gift(state), testGame: true }) : fail(NOT_DEV)

const isCount = (n: number) => Number.isInteger(n) && n > 0

/** Goes on with a ready-made game, such as a firm from `balance/stations/`. */
export function startTestGame(state: GameState, loaded: GameState): ActionResult {
  return change(state, () =>
    withOfferedSpeed({
      ...loaded,
      afk: { ...loaded.afk, run: null },
      briefing: createBriefing(loaded),
    }),
  )
}

/** The same sum for the firm, and for the company if there is one. */
export function giveMoney(state: GameState, amount: number): ActionResult {
  if (!Number.isFinite(amount) || amount <= 0) return fail('No amount.')
  return change(state, (before) =>
    [FIRM_ID, getMainCompany(before)?.id].reduce((next, id) => {
      const account = id ? getAccount(next, id) : undefined
      return account ? setAccount(next, { ...account, cash: account.cash + amount }) : next
    }, before),
  )
}

/** For everybody who works for the firm. */
export function giveLevels(state: GameState, levels: number): ActionResult {
  if (!isCount(levels)) return fail('No levels.')
  return change(state, (before) => grantLevels(before, levels))
}

/** For everybody who works for the firm. Who learns alone spends them at once. */
export function giveSkillPoints(state: GameState, points: number): ActionResult {
  if (!isCount(points)) return fail('No points.')
  return change(state, (before) => ({
    ...before,
    staff: before.staff.map((member) => followPlan({ ...member, giftedPoints: (member.giftedPoints ?? 0) + points })),
  }))
}
