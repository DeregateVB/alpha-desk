import { PROGRAM_BOLD, PROGRAM_BOOK, PROGRAM_MOST_SPEED, PROGRAM_SPEED } from '../data/config'
import type { GameState, StaffMember } from '../types/game'
import { FIRM_ID, getHelpDesk } from './accounts'
import { getEngineer, isDown } from './engineering'
import { getNature, getPersonModifiers } from './person'
import { getEffectiveness, isWorking } from './staffMember'

/**
 * Programs that a systems engineer writes for single traders. They collect the numbers and
 * split large orders, so the trader has their hands free. What to buy is still up to the
 * trader, so a program is only worth as much as whoever uses it:
 *
 *   book   they handle more money well. Careful engineers get the most out of this
 *   look   they study a trade in less time. Bold ones get the most out of this
 *
 * Whoever has no money for the extra room uses the time that it saves for their trades
 * (`getStudyTime`). So a program also helps in a small firm.
 */

type ProgramState = Pick<GameState, 'engineering' | 'staff' | 'tick'>

export interface ProgramEffects {
  book: number
  look: number
}

const NOTHING: ProgramEffects = { book: 1, look: 1 }

/** How much of the work of a trader their program knows. 0 to 1. */
export const getProgram = ({ engineering }: Pick<GameState, 'engineering'>, traderId: string): number =>
  Object.hasOwn(engineering.programs, traderId) ? (engineering.programs[traderId] ?? 0) : 0

/** What a program by this engineer does once it knows so much of the work. */
export function getEffectsOf(engineer: StaffMember, known: number): ProgramEffects {
  // Even a simple program takes over a good part of the dull work, so skill counts less and less.
  const quality = known * Math.sqrt(getEffectiveness(engineer))
  const bold = getNature(engineer).bold ?? 0
  const speed = PROGRAM_SPEED * quality * getPersonModifiers(engineer).machineMult * (1 + PROGRAM_BOLD * bold)
  return { book: 1 + PROGRAM_BOOK * quality * (1 - PROGRAM_BOLD * bold), look: 1 - Math.min(PROGRAM_MOST_SPEED, speed) }
}

/**
 * What a trader of the firm has from their program now. With a client they only get the time that
 * it saves, because the deadline runs there as well. How much of a client's money somebody handles
 * stays a matter of their level.
 */
export function getProgramEffects(state: ProgramState, trader: Pick<StaffMember, 'id' | 'accountId'>): ProgramEffects {
  const known = getProgram(state, trader.id)
  if (known <= 0 || getHelpDesk(trader.accountId) !== FIRM_ID || isDown(state)) return NOTHING
  const engineer = getEngineer(state)
  if (!engineer) return NOTHING
  // Programs run on without them, but only as well as before if somebody is there.
  const effects = getEffectsOf(engineer, isWorking(engineer) ? known : known / 2)
  return trader.accountId === FIRM_ID ? effects : { ...effects, book: 1 }
}

/** What a trader could invest and what they handle, from `getTraderBudget`. */
interface Room {
  limit: number
  handles: number
}

/** How long a trader with a program studies a trade, as a share of the usual time. */
export function getStudyTime({ book, look }: ProgramEffects, { limit, handles }: Room): number {
  if (book <= 1 || handles <= 0) return look
  // From 1, if none of the extra room is needed, to `book`, if all of it is.
  const used = Math.min(book, Math.max(1, (limit * book) / handles))
  return Math.max(1 - PROGRAM_MOST_SPEED, (look * used) / book)
}
