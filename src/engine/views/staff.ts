import { BURNOUT_WARNING_LEVEL, MAX_SKILL, MAX_STAFF_LEVEL, MIN_BREAK_AT, TICKS_PER_DAY } from '../../data/config'
import { ROLES } from '../../data/roles'
import { getSkillRank } from '../../data/skillRanks'
import { ARCHETYPES_BY_ID } from '../../data/staff'
import type { GameState, StaffCandidate, StaffMember, StaffRole } from '../../types/game'
import type { SpriteStateKey } from '../../types/sprites'
import { FIRM_ID, getAccount } from '../accounts'
import { getInterns, getStory } from '../applicants'
import { findJobOf } from '../clients'
import type { CoursesView } from '../courses'
import { getCoursesView } from '../courses'
import { getTraderStyle } from '../desk'
import { canTeach, getRewards, getTeaching, getXpToNextLevel } from '../experience'
import { getFocusReason, hasFocus } from '../focus'
import { getOfficeManager } from '../housekeeping'
import type { TeamworkView } from '../influence'
import { getTeamwork } from '../influence'
import { asKnown, getHrManager } from '../insight'
import type { KnownField } from '../knowledge'
import { getKnownFields } from '../knowledge'
import { getAssetLabel } from '../listings'
import { getModifiers } from '../modifiers'
import { getMomentChance, MOMENT_IDS } from '../moments'
import { countSeatedStaff, getStaffSlots } from '../office'
import { getSalary } from '../person'
import { getJobSeekers } from '../recruits'
import { getRiskOfficer } from '../riskOffice'
import { canLearn, getResetCost } from '../skillTree'
import { getBreakAt, getEffectiveness, isWorking } from '../staffMember'
import { canDo } from '../staffTasks'
import { isFeatureOn } from '../switches'
import { getAccountWorth } from '../worth'
import type { RuleField } from './automation'
import type { BonusView } from './bonuses'
import { getBonusViews } from './bonuses'
import type { AssetOptionGroup } from './choices'
import { getAssignmentKey, getAssignmentLabel, getAssignmentOptions } from './choices'
import type { ReserveView, TraderDeskView, TradeView } from './desk'
import { getReserveView, getTraderDeskView, getTradeView, toPercent } from './desk'
import type { ItemsView, PotentialView, SkillTreeView, SkillView, TraitsView } from './person'
import { getItemsView, getPotentialView, getSkillTreeView, getSkillViews, getTraitsView } from './person'

/** The people in the office, and who can be hired. */

export interface CandidateView {
  id: string
  name: string
  role: StaffRole
  title: string
  description: string
  spriteId: string
  skills: SkillView[]
  traits: TraitsView
  /** Null for someone without a limit of their own. */
  potential: PotentialView | null
  /** Market days until they take another job. Null if they never do. */
  leavesInDays: number | null
  hireCost: number
  salaryPerMinute: number
  canHire: boolean
  /** Why hiring is not possible now. */
  blockedReason: string | null
}

export type StaffStatus = 'working' | 'resting' | 'onBreak' | 'burnedOut'

export interface StaffView {
  id: string
  name: string
  role: StaffRole
  title: string
  /** Null for people of the trading firm itself. */
  employer: string | null
  spriteId: string
  spriteState: SpriteStateKey
  status: StaffStatus
  level: number
  /** What somebody with this skill is called. */
  rank: string
  /** Progress to the next level, 0 to 1. Null at the top level. */
  xpShare: number | null
  growth: GrowthView
  skills: SkillView[]
  traits: TraitsView
  potential: PotentialView | null
  morale: number
  burnout: number
  burnoutWarning: boolean
  /** When they take a break by themselves, and whether that is only for them. Null while breaks are switched off. */
  breakAt: (RuleField & { isOwn: boolean }) | null
  /** Null for a job that covers everything. */
  focus: FocusView | null
  /** For such a job: what they do now, one line each. */
  postReport: string[]
  /** Has skill points that wait for the player. */
  canLearn: boolean
  skillTree: SkillTreeView
  personalItems: ItemsView
  /** Null while courses are switched off. */
  courses: CoursesView | null
  /** Everyone of this role, such as "traders". */
  roleName: string
  salaryPerMinute: number
  /** Traders only. */
  desk: TraderDeskView | null
  /** Whom they helped, and who helped them. */
  teamwork: TeamworkView[]
  /** Lifetime result of closed trades after trading costs. */
  netAlpha: number
  tradingCosts: number
  salaryTotal: number
  /** Net alpha and open trades less salary. */
  contribution: number
}

/** What someone's level has opened, and what comes next. */
export interface GrowthView {
  next: RewardView | null
  /** Newest first. */
  opened: RewardView[]
  /** Chance of their special moment at each occasion, and how many there were. Null before it opens. */
  moments: { chance: number; count: number } | null
  /** Null for someone who cannot teach yet. */
  teaching: { studentId: string | null; xpMult: number; students: StudentView[] } | null
  /** Who teaches them. */
  teacher: string | null
}

export interface RewardView {
  key: string
  level: number
  name: string
  description: string
}

export interface StudentView {
  id: string
  name: string
  level: number
}

export interface StaffTabView {
  members: StaffView[]
  assignmentOptions: readonly AssetOptionGroup[]
  candidates: CandidateView[]
  slots: number
  salariesPerMinute: number
  /** Money in open trades, and how they stand. */
  invested: number
  openResult: number
  reserve: ReserveView
  trades: TradeView[]
  bonuses: BonusView[]
  paidFromDividends: number
  paidFromCash: number
}

/** What someone works on now. They choose it themselves. */
/** More would only make the card longer. */
const KNOWN_FIELDS_SHOWN = 3

export interface FocusView {
  label: string
  /** Null if they never picked anything themselves. */
  reason: string | null
  /** For how many days they have been working on it. Null together with `reason`. */
  days: number | null
  /** Key of what the player asked for. Null without a wish. */
  wishKey: string | null
  /** On loan, the client says what they work on. */
  isOnLoan: boolean
  /** The industries they know best, first. */
  knows: KnownField[]
}

function getFocusView(state: GameState, member: StaffMember): FocusView | null {
  if (!hasFocus(member)) return null
  const plan = state.focus.plans[member.id]
  const reason = plan ? getFocusReason(plan) : null
  return {
    label: getAssignmentLabel(state, member.assignment),
    reason,
    days: plan && reason ? (state.tick - plan.sinceTick) / TICKS_PER_DAY : null,
    wishKey: plan?.wish ? getAssignmentKey(plan.wish) : null,
    isOnLoan: findJobOf(state, member.id) !== undefined,
    knows: getKnownFields(state, member).slice(0, KNOWN_FIELDS_SHOWN),
  }
}

export function getStaffTabView(state: GameState): StaffTabView {
  const mods = getModifiers(state)
  const members = state.staff.map((member) => getStaffView(state, member))
  const slots = getStaffSlots(state)

  return {
    members,
    assignmentOptions: getAssignmentOptions(state),
    candidates: getJobSeekers(state)
      .map(({ person, leavesTick }) => ({
        ...getCandidateView(state, person, state.accounts.firm.cash, countSeatedStaff(state) < slots),
        leavesInDays: leavesTick && Math.max(1, Math.ceil((leavesTick - state.tick) / TICKS_PER_DAY)),
      }))
      .sort((a, b) => a.hireCost - b.hireCost),
    slots,
    salariesPerMinute: members.reduce((sum, member) => sum + member.salaryPerMinute, 0),
    invested: members.reduce((sum, { desk }) => sum + (desk?.invested ?? 0), 0),
    openResult: members.reduce((sum, { desk }) => sum + (desk?.openResult ?? 0), 0),
    reserve: getReserveView(state, state.accounts.firm),
    trades: state.desk.trades.map((trade) => getTradeView(state, trade)),
    bonuses: getBonusViews(mods),
    paidFromDividends: state.accounts.firm.upkeep.paidFromDividends,
    paidFromCash: state.accounts.firm.upkeep.paidFromCash,
  }
}

export interface FirstHireView {
  interns: (Omit<CandidateView, 'leavesInDays'> & { story: string })[]
  /** Shares from before that wait for somebody. */
  sharesWorth: number
}

/** Who could do the work of a firm in which nobody works. Null as soon as somebody does. */
export function getFirstHireView(state: GameState): FirstHireView | null {
  if (state.staff.length > 0) return null
  const { firm } = state.accounts
  return {
    interns: getInterns(state).map((intern) => ({
      ...getCandidateView(state, intern, firm.cash, true),
      story: getStory(intern),
    })),
    sharesWorth: getAccountWorth(state, firm) - firm.cash + firm.upkeep.unpaid,
  }
}

function getCandidateView(
  state: GameState,
  candidate: StaffCandidate,
  cash: number,
  hasSeat: boolean,
): Omit<CandidateView, 'leavesInDays'> {
  const archetype = ARCHETYPES_BY_ID.get(candidate.archetypeId)
  let blockedReason: string | null = null
  if (!hasSeat) blockedReason = 'No free seat'
  else if (cash < candidate.hireCost) blockedReason = 'Not enough cash'
  return {
    id: candidate.id,
    name: candidate.name,
    role: candidate.role,
    title: archetype?.name ?? '',
    description: archetype?.description ?? '',
    spriteId: archetype?.spriteId ?? '',
    skills: getSkillViews(candidate),
    traits: getTraitsView(state, candidate),
    potential: getPotentialView(state, candidate.id, candidate),
    hireCost: candidate.hireCost,
    salaryPerMinute: getSalary({ ...candidate, perks: [] }),
    canHire: blockedReason === null,
    blockedReason,
  }
}

/** What somebody with this skill is called in their job. */
const getRankName = (member: StaffMember): string =>
  member.role === 'trader' ? getTraderStyle(member).name : getSkillRank(getEffectiveness(member) * MAX_SKILL).name

function getGrowthView({ staff }: GameState, member: StaffMember): GrowthView {
  const rewards = getRewards(member.role).map(({ level, name, description }) => ({
    key: `${level}:${name}`,
    level,
    name,
    description,
  }))
  const isOpen = ({ level }: RewardView) => level <= member.level
  const chance = Math.max(0, ...MOMENT_IDS.map((id) => getMomentChance(member, id)))
  const xpMult = getTeaching(member)
  return {
    next: rewards.find((reward) => !isOpen(reward)) ?? null,
    opened: rewards.filter(isOpen).reverse(),
    moments: chance > 0 ? { chance, count: member.feats.moments ?? 0 } : null,
    teaching:
      xpMult > 0
        ? {
            studentId: member.studentId ?? null,
            xpMult,
            students: staff
              .filter((other) => canTeach(member, other))
              .map(({ id, name, level }) => ({ id, name, level })),
          }
        : null,
    teacher: staff.find(({ studentId }) => studentId === member.id)?.name ?? null,
  }
}

function getStaffView(state: GameState, member: StaffMember): StaffView {
  // What they earned is real. What they can do is only as far as the player knows them.
  const shown = asKnown(state, member)
  const desk = canDo(member, 'trade') ? getTraderDeskView(state, shown) : null
  const archetype = ARCHETYPES_BY_ID.get(member.archetypeId)
  const { record } = member
  const netAlpha = record.grossAlpha - record.tradingCosts
  const burnoutWarning = member.burnedOut || member.burnout >= BURNOUT_WARNING_LEVEL
  let spriteState: SpriteStateKey = isWorking(member) ? 'active' : 'idle'
  if (burnoutWarning) spriteState = 'stressed'
  let status: StaffStatus = member.resting ? 'resting' : 'working'
  if (member.onBreak && !member.resting) status = 'onBreak'
  if (member.burnedOut) status = 'burnedOut'

  return {
    id: member.id,
    name: member.name,
    role: member.role,
    title: archetype?.name ?? '',
    employer:
      member.accountId === FIRM_ID ? null : (getAccount(state, member.accountId)?.name ?? null),
    spriteId: archetype?.spriteId ?? '',
    spriteState,
    status,
    level: member.level,
    rank: getRankName(member),
    xpShare: member.level < MAX_STAFF_LEVEL ? member.xp / getXpToNextLevel(member.level) : null,
    growth: getGrowthView(state, shown),
    skills: getSkillViews(member),
    traits: getTraitsView(state, member),
    potential: getPotentialView(state, member.id, member),
    morale: member.morale,
    burnout: member.burnout,
    burnoutWarning,
    breakAt: isFeatureOn('breaks')
      ? { label: 'Takes a break at', value: toPercent(getBreakAt(state, member)), unit: 'percent', min: MIN_BREAK_AT * 100, max: 100, step: 5, isOwn: member.mandate.breakAt !== undefined }
      : null,
    focus: getFocusView(state, member),
    postReport: POST_REPORTS[member.role]?.(state, member) ?? [],
    canLearn: canLearn(member),
    skillTree: getSkillTreeView(
      member,
      getAccount(state, member.accountId)?.cash ?? 0,
      (branch) => getResetCost(member, branch),
    ),
    personalItems: getItemsView(member),
    courses: getCoursesView(state, member),
    roleName: ROLES[member.role].plural.toLowerCase(),
    salaryPerMinute: getSalary(member),
    desk,
    teamwork: getTeamwork(state, member.id),
    netAlpha,
    tradingCosts: record.tradingCosts,
    salaryTotal: record.salary,
    contribution: netAlpha + (desk?.openResult ?? 0) - record.salary,
  }
}

const countOf = (count: number, one: string, many = `${one}s`): string =>
  `${count} ${count === 1 ? one : many}`

/** What people with a post of their own did lately. A role without an entry shows nothing. */
const POST_REPORTS: Partial<
  Record<StaffRole, (state: GameState, member: StaffMember) => string[]>
> = {
  riskOfficer: (state, member) => {
    const stops = state.risk.stops.filter(({ accountId }) => accountId === member.accountId)
    const tickers = stops.map(({ assetId }) => getAssetLabel(state, assetId).ticker).join(', ')
    const { closedTrades, goodTrades } = member.record
    return [
      ...(getRiskOfficer(state, member.accountId) === member
        ? [`They have refused ${countOf(state.risk.refused[member.id] ?? 0, 'order')} that looked like a loss.`]
        : isWorking(member) ? ['A better colleague does this job already.'] : []),
      stops.length > 0 ? `Nobody may buy now: ${tickers}.` : 'No trades are stopped now.',
      closedTrades > 0
        ? `${countOf(closedTrades, 'earlier stop')}. The price was lower afterwards in ${goodTrades} of them.`
        : 'No results yet.',
    ]
  },
  officeManager: (state, member) => {
    const { cleaners, cleanliness } = state.office.housekeeping
    if (!isWorking(member)) return []
    if (getOfficeManager(state) !== member) return ['A better colleague does this job already.']
    return [
      `The office is ${Math.round(cleanliness * 100)}% clean, with ${countOf(cleaners, 'cleaner')}.`,
      ...(isFeatureOn('seating') ? [`${countOf(state.office.seats.length, 'pair')} of colleagues share a desk.`] : []),
    ]
  },
  hrManager: (state, member) => {
    if (!isWorking(member)) return []
    if (getHrManager(state) !== member) return ['A better colleague does this job already.']
    const count = Object.values(state.insight.opinions).filter(({ by }) => by === member.name).length
    return [`Has an opinion about ${countOf(count, 'person', 'people')} who may still hide something.`]
  },
}
