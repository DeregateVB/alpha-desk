import { DEV_GAME_SPEEDS } from '../../data/config'
import type { WorldId } from '../../data/tabs'
import type { GameSpeed, GameState } from '../../types/game'
import { getAccount, setAccount } from '../accounts'
import { beginAfk, finishAfk } from '../afk'
import { createBriefing } from '../briefing'
import { isDevMode, withOfferedSpeed } from '../devMode'
import { carryOut, getChoiceCost, getOpenQuestion, getPayer } from '../eventChoiceStage'
import { parseSave } from '../save'
import { createInitialState } from '../state'
import type { ActionResult } from './shared'
import { fail, ok } from './shared'

/** The game itself: speed, saves, being away, and answers to events. */

/** Answers the question of an event in one world. `null` lets everything go on as usual. */
export function answerEvent(state: GameState, world: WorldId, optionId: string | null): ActionResult {
  const question = getOpenQuestion(state, world)
  if (!question) return fail('The event is over.')
  if (optionId === null) return ok(carryOut(state, world, null))
  const option = question.choice.options.find(({ id }) => id === optionId)
  const accountId = getPayer(state, world)
  const account = accountId && getAccount(state, accountId)
  if (!option || !account) return fail('Unknown option.')
  const cost = getChoiceCost(state, option.effects)
  if (cost > account.cash) return fail('Not enough cash.')
  return ok(carryOut(setAccount(state, { ...account, cash: account.cash - cost }), world, option))
}

/** Hides the next goal of a world, or shows it again. */
export function setRoadHidden(state: GameState, world: WorldId, isHidden: boolean): ActionResult {
  const others = state.hiddenRoads.filter((id) => id !== world)
  return ok({ ...state, hiddenRoads: isHidden ? [...others, world] : others })
}

export function setGameSpeed(state: GameState, speed: GameSpeed): ActionResult {
  if (!DEV_GAME_SPEEDS.includes(speed)) return fail('Unknown speed.')
  return ok({ ...state, speed })
}

export function resetGame(state: GameState): ActionResult {
  // A new game inside a test game is a test too, or it would overwrite the real one.
  return ok({ ...createInitialState(), testGame: state.testGame })
}

/** Goes on with the game from a save file, such as one from the browser or the desktop app. */
export function importSave(current: GameState, text: string): ActionResult {
  const state = parseSave(text)
  if (!state) return fail('This is not a save of Alpha Desk, or it is from a newer version.')
  if (state.testGame && !isDevMode()) return fail('This is a test game from dev mode. Add ?dev to the address to load it.')
  return ok(withOfferedSpeed({ ...state, testGame: current.testGame || state.testGame }))
}

/** The game goes on without the player, who earns less but loses nothing. */
export function startAfk(state: GameState): ActionResult {
  return state.afk.run ? fail('AFK mode is on already.') : ok(beginAfk(state))
}

export function endAfk(state: GameState): ActionResult {
  return state.afk.run ? ok(finishAfk(state, state.afk.run)) : fail('AFK mode is not on.')
}

/** The player has read the briefing. The next one starts from here. */
export function closeBriefing(state: GameState): ActionResult {
  return ok({ ...state, briefing: createBriefing(state) })
}
