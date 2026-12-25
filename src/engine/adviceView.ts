import { ADVICE_LIMIT, RESEARCH_MAX_BOOST } from '../data/config'
import type { GameState, StaffMember } from '../types/game'
import { DIGGING, getAdviceAttention, getAdviceFactor, getAdviceLessons, getAdvisers, getBond, getParts } from './advice'
import { ADVICE_REASONS, DIGGING_REASONS } from './adviceStage'
import { getDeskTraders } from './backing'
import type { AttentionView } from './backingView'
import { getResearchStrength } from './desk'
import { describeInquiry } from './inquiryView'
import { getRoomTips } from './rooms'
import { getSeatResearch } from './seating'
import { covers, isWorking } from './staffMember'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'
import { getWatchlist } from './watchlist'

/** Whom an analyst helps, in words and numbers. Everything here only reads. */

/** Share of the gap to top skill that they close for a trader, on average over all that the trader follows. */
export function getHelpShare(state: GameState, analyst: StaffMember, trader: StaffMember): number {
  const assets = getWatchlist(state, trader)
  const factor = getSeatResearch(state, analyst.id, trader.id) * getRoomTips(state, analyst.id, trader.id) * getAdviceFactor(state, analyst, trader.id)
  const sum = assets
    .filter((def) => covers(analyst.assignment, def))
    .reduce((total, def) => total + Math.min(ADVICE_LIMIT, RESEARCH_MAX_BOOST * getResearchStrength(state, analyst, def.sector) * factor), 0)
  return sum / Math.max(1, assets.length)
}

/** From this on, two know each other well enough to say so. */
const WELL_KNOWN = 0.5
/** Below this, their help makes no difference that anybody would see. */
const HARDLY = 0.005

/** For the card of an analyst. Null for everybody else, and until they have looked around for the first time. */
export function getAdviceView(state: GameState, member: StaffMember): AttentionView | null {
  if (!canDo(member, 'advise') || !isFeatureOn('analystTime') || !state.attention.people[member.id]) return null
  const parts = getParts(state, member)
  const attention = getAdviceAttention(member)
  const traders = getDeskTraders(state, member.accountId)
    .map((trader) => {
      const part = parts[trader.id]
      const known = getBond(state, member.id, trader.id) >= WELL_KNOWN ? 'They know each other well' : null
      const help = part ? getHelpShare(state, member, trader) : 0
      const isApart = part && isWorking(member) && help < HARDLY
      return {
        id: trader.id,
        name: trader.name,
        units: part?.units ?? 0,
        reason: [isApart ? 'They hardly follow the same stocks' : part ? ADVICE_REASONS[part.reason] : null, known].filter(Boolean).join('. ') || null,
        limit: null,
        help: help < HARDLY ? 0 : help,
        isAway: !isWorking(trader),
      }
    })
    .sort((a, b) => b.units - a.units || b.help - a.help)
  const own = parts[DIGGING]
  const given = Object.values(parts).reduce((sum, { units }) => sum + units, 0)
  return {
    termId: 'advice',
    attention,
    free: Math.max(0, attention - given),
    isAway: !isWorking(member),
    traders: [
      ...traders,
      {
        id: DIGGING,
        name: 'News, bosses and unknown companies',
        units: own?.units ?? 0,
        reason: [own && DIGGING_REASONS[own.reason], describeInquiry(state, member)].filter(Boolean).join('. ') || null,
        limit: null,
        help: null,
        isAway: false,
      },
    ],
  }
}

export interface AdvisedByView {
  names: string[]
  /** Share of the gap to top skill that the best of them closes. */
  help: number
  lessons: number
}

/** For the card of a trader. Null if no analyst has time for them now. */
export function getAdvisedByView(state: GameState, trader: StaffMember): AdvisedByView | null {
  if (!isFeatureOn('analystTime')) return null
  const helpers = getAdvisers(state, trader)
    .map(({ name, ...rest }) => ({ name, help: getHelpShare(state, { name, ...rest }, trader) }))
    .filter(({ help }) => help >= HARDLY)
    .sort((a, b) => b.help - a.help)
  const [best] = helpers
  return best ? { names: helpers.map(({ name }) => name), help: best.help, lessons: getAdviceLessons(state, trader) - 1 } : null
}
