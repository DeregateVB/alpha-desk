import {
  BOSS_USUAL_SKILL,
  BOSS_USUAL_SPREAD,
  BOSS_GUESS_SCALE,
  MAX_SKILL,
  MIN_SKILL,
  TOO_SURE,
  VERDICT_BOAST,
  VERDICT_BOLD,
  VERDICT_REPORTS,
  VERDICT_TRUTH,
  VERDICT_WORTH_TELLING,
} from '../data/config'
import { CEO_POST } from '../data/bosses'
import { JUDGMENT_ERROR, SELF_KNOWLEDGE } from '../data/skillCurves'
import type {
  AccountId,
  AssetId,
  Boss,
  BossPostId,
  BossTeam,
  CompanyState,
  GameState,
  InquiriesState,
  StaffMember,
  StockDefinition,
  Verdict,
} from '../types/game'
import { getStockCompany } from './company'
import { readCurve } from './curve'
import { foresee, readDemand } from './foresight'
import { getLeaderStrength } from './growth'
import { getNature } from './person'
import { getScoutSkill } from './scouting'
import { isFeatureOn } from './switches'

/**
 * What analysts think of the people who run a company. An analyst guesses how good each of them
 * is, and says how sure they are. What follows for the stock is worked out with the normal rules
 * of growth: the company with these people, next to the same company with usual ones. A boss who
 * has been there for long has shown it in the results, so the price knows it and nothing is left.
 * Which company they look into is decided in `inquiryStage.ts`.
 */

export const createInquiries = (seed: number): InquiriesState => ({
  // Mixed, so that analysts never change the luck of the market.
  rngState: (seed ^ 0x3b9ac9ff) >>> 0,
  work: {},
  verdicts: [],
})

/** Everyone who has a job there now, by job. */
export const getBosses = ({ ceo, team }: Pick<BossTeam, 'ceo' | 'team'>): [BossPostId, Boss][] => [[CEO_POST, ceo], ...Object.entries(team)]

/** From 0 to 1. The skilled know when a guess is worth something. Others believe in it anyway, and bold ones more. */
export function getSureness(analyst: StaffMember): number {
  const skill = getScoutSkill(analyst)
  const error = BOSS_GUESS_SCALE * readCurve(JUDGMENT_ERROR, skill)
  const deserved = BOSS_USUAL_SPREAD ** 2 / (BOSS_USUAL_SPREAD ** 2 + error ** 2)
  const boast = VERDICT_BOAST * Math.max(0, TOO_SURE - deserved) * (1 - readCurve(SELF_KNOWLEDGE, skill))
  return Math.min(1, Math.max(0, deserved + boast + VERDICT_BOLD * (getNature(analyst).bold ?? 0)))
}

/** What the analyst still knows: whoever left does not count any more. */
export const getKnown = ({ guesses }: Pick<Verdict, 'guesses'>, { bosses }: CompanyState): [BossPostId, number][] =>
  bosses ? getBosses(bosses).flatMap(([postId, { id }]) => (guesses[postId]?.bossId === id ? [[postId, guesses[postId].skill]] : [])) : []

/** The same company, with other people in some of the jobs. */
function withSkills(company: CompanyState, skills: readonly [BossPostId, number][]): CompanyState {
  const { bosses, leader } = company
  if (!bosses) return company
  let { ceo, team } = bosses
  for (const [postId, value] of skills) {
    const skill = Math.min(MAX_SKILL, Math.max(MIN_SKILL, value))
    if (postId === CEO_POST) ceo = { ...ceo, skill }
    else if (team[postId]) team = { ...team, [postId]: { ...team[postId], skill } }
  }
  return { ...company, bosses: { ...bosses, ceo, team }, leader: leader && { ...leader, skill: ceo.skill } }
}

/** What some of its people do to a stock, next to usual ones, by each report after the next one. `skills` may be wrong. */
function getPeopleMoves(state: GameState, def: StockDefinition, skills: readonly [BossPostId, number][]): number[] {
  const now = getStockCompany(state, def)
  const believed = withSkills(now, skills)
  const usual = withSkills(now, skills.map(([postId]) => [postId, BOSS_USUAL_SKILL]))
  const demand = readDemand(state)(now, def.id) * Math.exp(getLeaderStrength(believed) - getLeaderStrength(now))
  const lead = getLeaderStrength(believed) - getLeaderStrength(usual)
  const gap = Math.log(demand / now.revenueAnnual)
  // Customers whom they won or lost already are in the sales, and in the price.
  const ahead = Number.isFinite(gap) && gap * lead > 0 ? Math.sign(lead) * Math.min(Math.abs(lead), Math.abs(gap)) : 0
  const moves = foresee(state, def, VERDICT_REPORTS, believed, demand)
  const others = foresee(state, def, VERDICT_REPORTS, usual, demand * Math.exp(-ahead))
  return moves.map((move, i) => VERDICT_TRUTH * (move - (others[i] ?? 0)))
}

/** Works out what a verdict means today. */
export function weighVerdict(state: GameState, def: StockDefinition, verdict: Omit<Verdict, 'moves' | 'movesTick'>): Verdict {
  const company = getStockCompany(state, def)
  const known = getKnown(verdict, company)
  const real = new Map(company.bosses ? getBosses(company.bosses).map(([postId, { skill }]) => [postId, skill]) : [])
  // A careful analyst says less than they think.
  const told = known.map(([postId, skill]): [BossPostId, number] => [postId, BOSS_USUAL_SKILL + verdict.sure * (skill - BOSS_USUAL_SKILL)])
  return {
    ...verdict,
    moves: {
      told: getPeopleMoves(state, def, told),
      truth: getPeopleMoves(state, def, known.map(([postId]) => [postId, real.get(postId) ?? BOSS_USUAL_SKILL])),
    },
    movesTick: state.tick,
  }
}

/** What is still to come by it, as a log. */
export const getToldMove = ({ moves }: Verdict): number => moves.told.reduce((sum, move) => sum + move, 0)

/** Verdicts of the people of an account, or of everybody, the surest for each stock. Null if there is none. */
export function getVerdicts(state: GameState, accountId?: AccountId): ((id: AssetId) => Verdict | undefined) | null {
  const { verdicts } = state.inquiries
  if (verdicts.length === 0 || !isFeatureOn('inquiries') || !isFeatureOn('bosses')) return null
  const team = new Set(state.staff.filter((member) => accountId === undefined || member.accountId === accountId).map(({ id }) => id))
  const best = new Map<AssetId, Verdict>()
  for (const verdict of verdicts) {
    if (team.has(verdict.analystId) && verdict.sure > (best.get(verdict.assetId)?.sure ?? -1)) best.set(verdict.assetId, verdict)
  }
  return best.size > 0 ? (id) => best.get(id) : null
}

/** Which stocks an analyst tells the traders of an account to look at. */
export function getTipped(state: GameState, accountId: AccountId): (id: AssetId) => boolean {
  const getVerdict = getVerdicts(state, accountId)
  return (id) => {
    const verdict = getVerdict?.(id)
    return verdict !== undefined && getToldMove(verdict) >= VERDICT_WORTH_TELLING
  }
}
