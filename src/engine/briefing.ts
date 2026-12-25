import { BRIEFING_MIN_DAYS, TICKS_PER_DAY } from '../data/config'
import type { WorldId } from '../data/tabs'
import type { BriefingLook, BriefingState, GameState, StaffMember } from '../types/game'
import { getAccount } from './accounts'
import { getResults } from './company'
import { getMainCompany } from './factory'
import { getUnitPrice } from './fund'
import { RATE_PERIOD } from './realTime'
import { getRescueDebt } from './rescue'
import { getFirmWorth } from './worth'

/**
 * The report for a player who comes back. It remembers how things stood when the
 * player closed the last one, and `briefingView.ts` compares that with now. It only
 * reads the game and never changes it.
 */

type ReadableState = Omit<GameState, 'briefing'>

export interface BriefingFigure {
  label: string
  world: WorldId
  /**
   * `money` shows the amount and its change. `growth` shows only the change, in percent.
   * `rate` is a yearly amount, shown for the time that all rates are shown for.
   */
  kind: 'money' | 'rate' | 'growth'
  /** Null while the player has no such thing. */
  read: (state: ReadableState) => number | null
}

/** The numbers on top, by an id that saves use. Add or delete one here, and nowhere else. */
export const FIGURES: Readonly<Record<string, BriefingFigure>> = {
  firm: {
    label: 'Trading firm',
    world: 'firm',
    kind: 'money',
    read: (state) => getFirmWorth(state) - getRescueDebt(state),
  },
  company: {
    label: `My company, profit ${RATE_PERIOD.long}`,
    world: 'company',
    kind: 'rate',
    read: (state) => {
      const main = getMainCompany(state)
      return main && getResults(state, main.company).profitAnnual
    },
  },
  startup: {
    label: 'My company, cash',
    world: 'company',
    kind: 'money',
    read: (state) => (state.startup ? (getAccount(state, state.startup.accountId)?.cash ?? 0) : null),
  },
  fund: {
    label: 'My fund, return',
    world: 'firm',
    kind: 'growth',
    read: (state) => (state.fund ? getUnitPrice(state) : null),
  },
}

/** What a person has earned so far, after the costs of their trades. */
export const getEarned = ({ record }: StaffMember): number => record.grossAlpha - record.tradingCosts

/** How things stand now, to compare with later. */
function takeLook(state: ReadableState): BriefingLook {
  return {
    tick: state.tick,
    figures: Object.fromEntries(
      Object.entries(FIGURES).flatMap(([id, { read }]) => {
        const value = read(state)
        return value === null ? [] : [[id, value]]
      }),
    ),
    people: Object.fromEntries(state.staff.map((member) => [member.id, getEarned(member)])),
  }
}

/** Whatever somebody earned before they came is not news. */
export const startCounting = (state: GameState, member: StaffMember): GameState => ({
  ...state,
  briefing: { ...state.briefing, look: { ...state.briefing.look, people: { ...state.briefing.look.people, [member.id]: getEarned(member) } } },
})

/** Closed, and starting from now. */
export const createBriefing = (state: ReadableState): BriefingState => ({
  isOpen: false,
  look: takeLook(state),
})

/**
 * Opens the briefing if enough happened while the player was away. A closed game stands
 * still, so for a player who opens it again, that is the time since the last briefing.
 */
export function offerBriefing(state: GameState, awaySinceTick = state.briefing.look.tick): GameState {
  if (state.briefing.isOpen) return state
  if (state.tick - awaySinceTick < BRIEFING_MIN_DAYS * TICKS_PER_DAY) return state
  return { ...state, briefing: { ...state.briefing, isOpen: true } }
}
