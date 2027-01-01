import { MAX_SKILL, TICKS_PER_DAY } from '../data/config'
import { RIVAL_EVENTS } from '../data/rivals'
import { getSkillRank } from '../data/skillRanks'
import { ARCHETYPES_BY_ID } from '../data/staff'
import type { GameState, Rival, RivalTie, StaffMember } from '../types/game'
import { getAssetLabel } from './listings'
import { describeCharacter } from './minds'
import { countSeatedStaff, getOfficeTier, getStaffSlots } from './office'
import { getSalary } from './person'
import { enter } from './rivalFirm'
import { getAskPrice, getAskReasons } from './rivalOffer'
import { getRivalTier, getStance } from './rivalStance'
import { getFounderCharacter, getFounderSkill, getRivalWorth } from './rivals'
import { getEffectiveness } from './staffMember'
import { isFeatureOn } from './switches'
import { getSkillViews, type SkillView } from './views/person'
import { getFirmWorth } from './worth'

/** What the page about rival firms shows. The player sees what anybody next door could see, and never what is hidden about people. */

export interface RivalPersonView {
  id: string
  name: string
  title: string
  rank: string
  spriteId: string
  level: number
  skills: SkillView[]
  salaryPerMinute: number
  /** Gains of all closed trades. Null for whoever does not trade. */
  earned: number | null
  isStar: boolean
  tie: RivalTie | null
  ask: {
    price: number
    reasons: { label: string; isFor: boolean }[]
    /** Null if the player can ask now. */
    problem: string | null
    /** Days until they listen again. */
    againInDays: number | null
  }
}

export interface RivalView {
  id: number
  name: string
  founder: { name: string; rank: string; character: string; paid: number }
  worth: number
  players: number
  office: { name: string; taken: number; seats: number }
  /** How large a firm it is, and how its founder reads the times. */
  tier: string
  stance: string
  daysOld: number
  /** Oldest first, with how both are now at the end. */
  curve: { daysAgo: number; worth: number; players: number }[]
  /** Its largest shares, by what they are worth now. */
  holdings: { id: string; ticker: string; name: string; worth: number; gain: number }[]
  shares: number
  people: RivalPersonView[]
  story: { key: string; daysAgo: number; text: string; reason: string | null; tone: 'up' | 'down' | 'mixed' }[]
}

const HOLDINGS_SHOWN = 5

function getPerson(state: GameState, rival: Rival, member: StaffMember, hasSeat: boolean): RivalPersonView {
  const archetype = ARCHETYPES_BY_ID.get(member.archetypeId)
  const price = getAskPrice(member)
  const until = rival.asked[member.id] ?? 0
  let problem: string | null = null
  if (until > state.tick) problem = 'Has just said no'
  else if (!hasSeat) problem = 'You have no free seat'
  else if (state.accounts.firm.cash < price) problem = 'Not enough cash'
  return {
    id: member.id,
    name: member.name,
    title: archetype?.name ?? '',
    rank: getSkillRank(getEffectiveness(member) * MAX_SKILL).name,
    spriteId: archetype?.spriteId ?? '',
    level: member.level,
    skills: getSkillViews(member),
    salaryPerMinute: getSalary(member),
    earned: member.role === 'trader' ? member.record.grossAlpha - member.record.tradingCosts : null,
    isStar: rival.starIds.includes(member.id),
    tie: rival.ties[member.id] ?? null,
    ask: {
      price,
      reasons: getAskReasons(state, rival, member),
      problem,
      againInDays: until > state.tick ? Math.ceil((until - state.tick) / TICKS_PER_DAY) : null,
    },
  }
}

function getRivalView(state: GameState, rival: Rival): RivalView {
  const { firm } = rival
  const view = enter(state, firm)
  const worth = getRivalWorth(state, firm)
  const players = getFirmWorth(state)
  const ago = (tick: number) => Math.max(0, (state.tick - tick) / TICKS_PER_DAY)
  const hasSeat = countSeatedStaff(state) < getStaffSlots(state)
  const holdings = Object.entries(firm.accounts.firm.holdings)
    .map(([id, { shares, costBasis }]) => {
      const value = shares * (state.assets[id]?.price ?? 0)
      return { id, ...getAssetLabel(state, id), worth: value, gain: value - costBasis }
    })
    .sort((a, b) => b.worth - a.worth)
  return {
    id: rival.id,
    name: rival.name,
    founder: {
      name: rival.founderName,
      rank: getSkillRank(getFounderSkill(state, rival)).name,
      character: describeCharacter(getFounderCharacter(state, rival)),
      paid: rival.paidToFounder,
    },
    worth,
    players,
    office: { name: getOfficeTier(view).name, taken: firm.staff.length, seats: getStaffSlots(view) },
    tier: getRivalTier(worth).name,
    stance: getStance(rival.stance).name,
    daysOld: ago(rival.openedTick),
    curve: [...rival.history.map((moment) => ({ daysAgo: ago(moment.tick), worth: moment.worth, players: moment.players })), { daysAgo: 0, worth, players }],
    holdings: holdings.slice(0, HOLDINGS_SHOWN),
    shares: holdings.reduce((sum, holding) => sum + holding.worth, 0),
    people: firm.staff.map((member) => getPerson(state, rival, member, hasSeat)),
    story: rival.log.map((event, index) => ({
      key: `${event.tick}:${rival.log.length - index}:${event.name}`,
      daysAgo: Math.floor(ago(event.tick)),
      text: RIVAL_EVENTS[event.kind].text(event),
      reason: event.reason ?? null,
      tone: RIVAL_EVENTS[event.kind].tone,
    })),
  }
}

export const getRivalViews = (state: GameState): RivalView[] => state.rivals.list.map((rival) => getRivalView(state, rival))

export interface RivalSummary {
  name: string
  worth: number
  people: number
  /** Whom the player knows there. */
  known: string[]
  last: string | null
}

/** For the overview. Null before there is anybody to compare with. */
export function getRivalSummary(state: GameState): RivalSummary | null {
  const [rival] = state.rivals.list
  if (!isFeatureOn('rivals') || !rival || rival.firm.staff.length === 0) return null
  const [last] = rival.log
  return {
    name: rival.name,
    worth: getRivalWorth(state, rival.firm),
    people: rival.firm.staff.length,
    known: rival.firm.staff.filter(({ id }) => rival.ties[id]).map(({ name }) => name),
    last: last ? RIVAL_EVENTS[last.kind].text(last) : null,
  }
}
