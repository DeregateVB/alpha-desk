import { getPromotions, type PromotionView } from '../promotions'
import { ERA_LEVEL_CAPS, MASTER_LEVEL } from '../../data/config'
import { getReputation } from '../firmPath'
import { bandPromotionGate, getLevelEra, getNextBandUnlock, getMasteryRank } from '../mastery'
import { BURNOUT_WARNING_LEVEL, MAX_SKILL, MAX_STAFF_LEVEL, MIN_BREAK_AT, TICKS_PER_DAY } from '../../data/config'
import { ROLES } from '../../data/roles'
import { getSkillRank } from '../../data/skillRanks'
import { ARCHETYPES_BY_ID } from '../../data/staff'
import type { GameState, StaffCandidate, StaffMember, StaffRole } from '../../types/game'
import type { SpriteStateKey } from '../../types/sprites'
import { FIRM_ID, getAccount } from '../accounts'
import { getInterns, getStory } from '../applicants'
import { findJobOf } from '../clients'
import type { AttentionView, SettingView } from '../backingView'
import { getAdviceView } from '../adviceView'
import { getClientTimeView } from '../clientTimeView'
import { getDealTimeView } from '../dealView'
import { getMemoriesView, type MemoriesView } from '../memories'
import { getLifeGoal } from '../lifeGoals'
import { getLifeGoalView, type LifeGoalView } from '../lifeGoalView'
import { getEngineerTimeView, getProgramView, type ProgramView } from '../engineerView'
import { getDeskRoomView } from './rooms'
import { getOfficeTimeView, getSupportedByView, type SupportedByView } from '../officeTimeView'
import { getCaredByView, getHrTimeView, type CaredByView } from '../hrTimeView'
import { getWatchingView } from '../watchingView'
import { getLeaderView, getSettingView } from '../backingView'
import type { CoursesView } from '../courses'
import { getCoursesView } from '../courses'
import { getTraderStyle } from '../desk'
import { canTeach, getRewards, getTeaching, getXpToNextLevel } from '../experience'
import { getExpertView, type ExpertView } from '../experts'
import { getFocusReason, hasFocus } from '../focus'
import type { TeamworkView } from '../influence'
import { getTeamwork } from '../influence'
import { asKnown } from '../insight'
import type { KnownField } from '../knowledge'
import { getKnownFields } from '../knowledge'
import { getModifiers } from '../modifiers'
import { getMomentChance, MOMENT_IDS } from '../moments'
import { countSeatedStaff, getStaffSlots } from '../office'
import { getSalary } from '../person'
import { getJobSeekers, getRecruitHold } from '../recruits'
import { getHunters } from '../rivals'
import { canLearn, getResetCost } from '../skillTree'
import { getBreakAt, getEffectiveness, isWorking } from '../staffMember'
import type { ReportView } from '../staffReportView'
import { getReportView } from '../staffReportView'
import { getBrought } from '../staffReports'
import { canDo } from '../staffTasks'
import { isFeatureOn } from '../switches'
import { getTrialFee, getTrialProblem, hasTrialChair, isOnTrial } from '../trial'
import { getHiringBoard, type HiringBoardView } from './hiringBoard'
import { getAccountName, isManaged, getTeamHireProblem } from '../teams'
import { getAccountWorth } from '../worth'
import { getTrialView, type TrialView } from './trial'
import type { RuleField } from './automation'
import type { BonusView } from './bonuses'
import { getBonusViews } from './bonuses'
import type { AssetOptionGroup } from './choices'
import { getAssignmentKey, getAssignmentLabel, getAssignmentOptions } from './choices'
import type { ReserveView, TraderDeskView, TradeView } from './desk'
import { getReserveView, getTraderDeskView, getTradeView, toPercent } from './desk'
import type { ItemsView, PotentialView, SkillTreeView, SkillView, TraitView, TraitsView } from './person'
import { getHonourViews, getItemsView, getPotentialView, getSkillTreeView, getSkillViews, getTraitsView } from './person'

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
  /** What the player should know about somebody who had a job before. Null for everyone else. */
  past: string | null
  /** Market days until they take another job. Null if they never do. */
  leavesInDays: number | null
  /** The HR manager can ask them to wait, for so many days more. Null if nobody can. */
  hold: { manager: string; days: number; problem: string | null } | null
  /** Whether an ad leaves them on the list. Null for people whom no ad replaces. */
  isPinned: boolean | null
  /** Extra teams that they could start in, and why not now. */
  teams: { id: number; name: string; problem: string | null }[]
  hireCost: number
  salaryPerMinute: number
  canHire: boolean
  /** Why hiring is not possible now. */
  blockedReason: string | null
  /** What a trial costs, and why it is not possible now. Null while there is no chair for one. */
  trial: { fee: number; problem: string | null } | null
}

export type StaffStatus = 'working' | 'resting' | 'onBreak' | 'burnedOut'

export interface StaffView {
  id: string
  name: string
  role: StaffRole
  title: string
  /** Null for people of the trading firm itself. */
  employer: string | null
  isOnTrial: boolean
  spriteId: string
  spriteState: SpriteStateKey
  status: StaffStatus
  level: number
  /** What somebody with this skill is called. */
  rank: string
  /** Progress to the next level, 0 to 1. Null at the top level. */
  xpShare: number | null
  /** The era of their level, what it opens next, and whether the firm's name holds them back. */
  band: { era: string; note: string; isWaiting: boolean; rank: number }
  /** Ways that an intern can grow into. Null for everybody else. */
  promotions: PromotionView[] | null
  growth: GrowthView
  skills: SkillView[]
  traits: TraitsView
  /** Title perks and books earned at work. */
  honours: TraitView[]
  potential: PotentialView | null
  morale: number
  burnout: number
  burnoutWarning: boolean
  /** When they take a break by themselves, and whether that is only for them. Null while breaks are switched off. */
  breakAt: (RuleField & { isOwn: boolean }) | null
  /** Null for a job that covers everything. */
  focus: FocusView | null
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
  /** What the player sets for their job. Null for a job without a setting. */
  setting: SettingView | null
  /** Whom they give their attention. Only for some jobs, and only for whoever has the post now. */
  helps: AttentionView | null
  /** What the HR manager does for them. */
  cared: CaredByView | null
  /** What the office manager does for them. */
  supported: SupportedByView | null
  /** The program that a systems engineer wrote for them. */
  program: ProgramView | null
  /** What they want from life. Null for jobs without goals. */
  lifeGoal: LifeGoalView | null
  /** Stocks that they cannot forget. Null without any. */
  memories: MemoriesView | null
  room: ReturnType<typeof getDeskRoomView>
  /** Whom they helped, and who helped them. */
  teamwork: TeamworkView[]
  /** Lifetime result of closed trades after trading costs. */
  netAlpha: number
  tradingCosts: number
  salaryTotal: number
  /** Net alpha and open trades less salary. */
  contribution: number
  /** Whether they are worth their wage. Null while nothing is known. */
  report: ReportView | null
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
  /** Null while there is no chair for a trial. */
  trial: TrialView | null
  assignmentOptions: readonly AssetOptionGroup[]
  candidates: CandidateView[]
  /** Null while it is switched off. */
  hiringBoard: HiringBoardView | null
  slots: number
  /** People who need a seat in the office. Extra teams have their own. */
  seated: number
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
  /** Null for those who cannot become experts. */
  expert: ExpertView | null
  /** The industry that their goal in life is about. Null without such a goal. */
  dream: string | null
}

function getFocusView(state: GameState, member: StaffMember): FocusView | null {
  if (!hasFocus(member)) return null
  const plan = state.focus.plans[member.id]
  const reason = plan ? getFocusReason(plan) : null
  const goal = getLifeGoal(state, member.id)
  return {
    label: getAssignmentLabel(state, member.assignment),
    reason,
    days: plan && reason ? (state.tick - plan.sinceTick) / TICKS_PER_DAY : null,
    wishKey: plan?.wish ? getAssignmentKey(plan.wish) : null,
    isOnLoan: findJobOf(state, member.id) !== undefined,
    knows: getKnownFields(state, member).slice(0, KNOWN_FIELDS_SHOWN),
    expert: getExpertView(state, member),
    dream: goal?.goal.goalId === 'expert' ? goal.goal.aboutName : null,
  }
}

export function getStaffTabView(state: GameState): StaffTabView {
  const mods = getModifiers(state)
  const members = state.staff.filter((member) => !isManaged(state, member)).map((member) => getStaffView(state, member))
  const slots = getStaffSlots(state)
  const seated = countSeatedStaff(state)
  const managed = new Set(state.staff.filter((member) => isManaged(state, member)).map(({ id }) => id))

  return {
    members,
    trial: getTrialView(state, members),
    hiringBoard: getHiringBoard(state),
    assignmentOptions: getAssignmentOptions(state),
    candidates: getJobSeekers(state)
      .map(({ person, leavesTick }) => ({
        ...getCandidateView(state, person, state.accounts.firm.cash, seated < slots),
        hold: getHoldView(state, person.id),
        isPinned: getPinned(state, person.id),
        teams: getTeamChoices(state, person),
        leavesInDays: leavesTick && Math.max(1, Math.ceil((leavesTick - state.tick) / TICKS_PER_DAY)),
      }))
      .sort((a, b) => a.hireCost - b.hireCost),
    slots,
    seated,
    salariesPerMinute: members.reduce((sum, member) => sum + member.salaryPerMinute, 0),
    invested: members.reduce((sum, { desk }) => sum + (desk?.invested ?? 0), 0),
    openResult: members.reduce((sum, { desk }) => sum + (desk?.openResult ?? 0), 0),
    reserve: getReserveView(state, state.accounts.firm),
    trades: state.desk.trades.filter(({ traderId }) => !managed.has(traderId)).map((trade) => getTradeView(state, trade)),
    bonuses: getBonusViews(mods),
    paidFromDividends: state.accounts.firm.upkeep.paidFromDividends,
    paidFromCash: state.accounts.firm.upkeep.paidFromCash,
  }
}

export interface FirstHireView {
  /** One group for each way to trade. */
  types: { id: string; heading: string; text: string; people: (Omit<CandidateView, 'leavesInDays' | 'hold' | 'isPinned' | 'teams'> & { story: string })[] }[]
  /** Shares from before that wait for somebody. */
  sharesWorth: number
}

/** Who could do the work of a firm in which nobody works. Null as soon as somebody does. */
export function getFirstHireView(state: GameState): FirstHireView | null {
  if (state.staff.length > 0) return null
  const { firm } = state.accounts
  const interns = getInterns(state)
  return {
    types: [...ARCHETYPES_BY_ID.values()].flatMap(({ id, firstJob }) => {
      const people = interns
        .filter(({ archetypeId }) => archetypeId === id)
        .map((intern) => ({ ...getCandidateView(state, intern, firm.cash, true), story: getStory(intern) }))
      return firstJob && people.length > 0 ? [{ id, ...firstJob, people }] : []
    }),
    sharesWorth: getAccountWorth(state, firm) - firm.cash + firm.upkeep.unpaid,
  }
}

function getPinned(state: GameState, id: string): boolean | null {
  const recruit = state.recruits.pool.find(({ person }) => person.id === id)
  return recruit && isFeatureOn('hiringPool') ? (recruit.isPinned ?? false) : null
}

const getTeamChoices = (state: GameState, person: StaffCandidate): CandidateView['teams'] =>
  isFeatureOn('teamHiring') && (canDo(person, 'trade') || canDo(person, 'advise'))
    ? state.teams.list.map((team) => ({ id: team.id, name: getAccountName(state, team.accountId), problem: getTeamHireProblem(state, team, person) }))
    : []

function getHoldView(state: GameState, id: string): CandidateView['hold'] {
  const hold = getRecruitHold(state, id)
  return hold && { manager: hold.manager.name, days: hold.days, problem: hold.problem }
}

function getPast(state: GameState, id: string): string | null {
  const hunter = getHunters(state).find(({ member }) => member.id === id)
  if (!hunter) return null
  const rank = getMasteryRank(hunter.member.skills)
  return `Level ${hunter.member.level}${rank > 0 ? `, mastery rank ${rank}` : ''}, ${hunter.tie === 'worked' ? 'worked for you' : 'worked next door'}`
}

function getCandidateView(
  state: GameState,
  candidate: StaffCandidate,
  cash: number,
  hasSeat: boolean,
): Omit<CandidateView, 'leavesInDays' | 'hold' | 'isPinned' | 'teams'> {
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
    past: getPast(state, candidate.id),
    hireCost: candidate.hireCost,
    salaryPerMinute: getSalary({ ...candidate, perks: [] }),
    canHire: blockedReason === null,
    blockedReason,
    trial: hasTrialChair(state) ? { fee: getTrialFee(candidate), problem: getTrialProblem(state, candidate) } : null,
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
    isOnTrial: isOnTrial(state, member.id),
    spriteId: archetype?.spriteId ?? '',
    spriteState,
    status,
    level: member.level,
    rank: getRankName(member),
    xpShare: member.level < MAX_STAFF_LEVEL ? member.xp / getXpToNextLevel(member.level) : null,
    band: getBandView(state, member),
    promotions: getPromotions(member),
    growth: getGrowthView(state, shown),
    skills: getSkillViews(member),
    traits: getTraitsView(state, member),
    honours: getHonourViews(member),
    potential: getPotentialView(state, member.id, member),
    morale: member.morale,
    burnout: member.burnout,
    burnoutWarning,
    breakAt: isFeatureOn('breaks')
      ? { label: 'Takes a break at', value: toPercent(getBreakAt(state, member)), unit: 'percent', min: MIN_BREAK_AT * 100, max: 100, step: 5, isOwn: member.mandate.breakAt !== undefined }
      : null,
    focus: getFocusView(state, member),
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
    setting: getSettingView(member),
    helps: getLeaderView(state, member) ?? getAdviceView(state, member) ?? getWatchingView(state, member) ?? getHrTimeView(state, member) ?? getOfficeTimeView(state, member) ?? getClientTimeView(state, member) ?? getDealTimeView(state, member) ?? getEngineerTimeView(state, member),
    supported: getSupportedByView(state, member),
    program: getProgramView(state, member),
    lifeGoal: getLifeGoalView(state, member),
    memories: getMemoriesView(state, member),
    room: getDeskRoomView(state, member),
    cared: getCaredByView(state, member),
    teamwork: getTeamwork(state, member.id),
    netAlpha,
    tradingCosts: record.tradingCosts,
    salaryTotal: record.salary,
    contribution: getBrought(state, member) - record.salary,
    report: getReportView(state, member),
  }
}

function getBandView(state: GameState, { role, level, skills }: StaffMember): StaffView['band'] {
  const era = getLevelEra(level)
  const isWaiting = level >= bandPromotionGate(getReputation(state)) && level < MAX_STAFF_LEVEL
  const next = getNextBandUnlock(role, level)
  // Day one says little: how far an era goes only counts for somebody near its end.
  const name = level > MASTER_LEVEL ? `${era} level, up to ${ERA_LEVEL_CAPS.find(({ name }) => name === era)?.to}` : `${era} level`
  const note = isWaiting
    ? 'The firm needs a greater name before anybody goes further. Their experience is kept.'
    : next
      ? `${name}. At level ${next.level}: ${next.text}.`
      : `${name}.`
  return { era, note, isWaiting, rank: getMasteryRank(skills) }
}
