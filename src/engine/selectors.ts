import {
  RULE_TEMPLATES,
  SIZING_MODES,
  TRIGGERS,
  type NumberRange,
  type RuleUnit,
} from '../data/automation'
import {
  BURNOUT_WARNING_LEVEL,
  CLEAR_OPINION,
  MAX_AUTOMATION_RULES,
  MAX_RULE_COOLDOWN_TICKS,
  MAX_SKILL,
  MAX_STAFF_LEVEL,
  MIN_BREAK_AT,
  RESCUE_REPAY_FROM,
  SECONDS_PER_YEAR,
  TICKS_PER_DAY,
  TICKS_PER_SECOND,
} from '../data/config'
import { getSkillRank } from '../data/skillRanks'
import { POTENTIAL_RANKS, type PotentialRank } from '../data/potentialRanks'
import { ITEMS_BY_ID } from '../data/items'
import { EQUIPMENT } from '../data/equipment'
import { OFFICE_TIERS } from '../data/offices'
import { REGIMES } from '../data/regimes'
import { ROLES } from '../data/roles'
import { ARCHETYPES_BY_ID, SKILL_LABELS, SKILL_NOTES } from '../data/staff'
import type {
  AccountId,
  AccountState,
  AssetDefinition,
  EtfDefinition,
  AutomationRule,
  CashReserve,
  DeskTrade,
  EquipmentItem,
  CompanyModifiers,
  FactoryModifiers,
  GameModifiers,
  GameState,
  OfficeTier,
  RuleActionType,
  RuleTarget,
  RuleSizingMode,
  SlotUsage,
  StaffAssignment,
  StaffCandidate,
  TraitRarity,
  StaffMember,
  StaffRole,
  Learner,
  PersonModifiers,
  Perk,
  Rarity,
  SkillBranch,
  SkillPlan,
} from '../types/game'
import type { SpriteStateKey } from '../types/sprites'
import { FIRM_ID, getAccount } from './accounts'
import { getCheckIntervalDays, planRule } from './automation'
import { getRuleName, isSweeping } from './automationRule'
import {
  canTeach,
  getItemSlots,
  getNextPointLevel,
  getNextSlotLevel,
  getRewards,
  getTeaching,
  getXpToNextLevel,
} from './experience'
import { getMomentChance, MOMENT_IDS } from './moments'
import { getTeamwork, viewContributions, type ContributionView, type TeamworkView } from './influence'
import { getReasonLabel, getTraderBudget, getTraderStyle } from './desk'
import { getNetYield } from './dividends'
import { getCompanyFigures } from './investors'
import { FEATS, getItemsInUse, getPossibleItems, isInUse, type ItemOwner } from './items'
import { getAssetLabel, getMarket } from './listings'
import { getLookView, type LookView } from './looks'
import { getInvestable } from './reserve'
import { getRegime, getRegimeForecast } from './macro'
import { getFundParts, getPriceReasons, type PriceReason } from './moves'
import { getPositionStory, getTradeStory, type TradeStory } from './tradeStory'
import { getModifiers, getSourceModifiers } from './modifiers'
import {
  countSeatedStaff,
  countTooMany,
  getFittingGear,
  getNextOfficeTier,
  getOfficeRefund,
  getPreviousOfficeTier,
  getOfficeTier,
  getOwnedLevel,
  getResaleValue,
  getSlotUsage,
  getStaffSlots,
  isInstalled,
} from './office'
import { findJobOf } from './clients'
import { getAssignments, getFocusReason, hasFocus } from './focus'
import { getKnownFields, type KnownField } from './knowledge'
import { getSalary } from './person'
import { getFreeHolding, getPositions } from './positions'
import { asKnown, getHrManager, getInsight, getInsightShare } from './insight'
import { getPotentialGuess, getPotentialRank, getPotentialShare, type PotentialGuess } from './potential'
import { getJobSeekers } from './recruits'
import { getRescueDebt, getRescueOffer, type RescueOffer } from './rescue'
import { canFindLine, findLine } from './skillLines'
import {
  canLearn,
  getNextSteps,
  getOwnBranches,
  getPointsIn,
  getResetCost,
  getSkillPoints,
  getStages,
  getUsualPlan,
  hasLearned,
} from './skillTree'
import { getCoursesView, type CoursesView } from './courses'
import { getBreakAt, getEffectiveness, isWorking } from './staffMember'
import { getAvailableShares, getFloat } from './supply'
import { maxAffordableShares } from './trading'
import { getOfficeManager } from './housekeeping'
import { getRiskOfficer } from './riskOffice'
import { getInterns, getStory } from './applicants'
import { getUpkeepBreakdown, type UpkeepBreakdown } from './upkeep'
import { getAccountWorth } from './worth'
import { isFeatureOn, onlyOn } from './switches'
import { getKnownTraits, getPossibleTraits, type Born } from './traits'
import { getCloseness, getSeatResearch, getSeatXp } from './seating'
import { canDo } from './staffTasks'
import { TRAIT_RARITIES } from '../data/traits'
import { ABILITIES } from '../data/abilities'
import { RARITIES } from '../data/rarities'

/** Derived values for the UI, so that components never do game math. */

export interface HudView {
  netWorth: number
  cash: number
  /** At 1x speed. */
  dividendsPerMinute: number
  /** Dividends divided by upkeep. 1 = 100%, also when there is no upkeep. */
  overheadCoverage: number
  upkeepPerMinute: number
  /** Overdue costs. Already taken off net worth. */
  unpaid: number
  /** What is left of the rescue loan. Already taken off net worth. */
  loan: number
}

export interface MarketRow {
  def: AssetDefinition
  price: number
  /** Change across the sparkline's window. 0.05 = +5%. */
  change: number
  history: readonly number[]
  netYield: number
  /** Null for funds. */
  company: { marketCap: number; priceEarnings: number | null; growthAnnual: number } | null
  /** Null for stocks. */
  fund: {
    count: number
    largest: readonly string[]
    /** Of all its stocks together. Null if it rises when they fall. */
    figures: { priceEarnings: number | null; growthAnnual: number } | null
  } | null
  /** What moved the price lately, the biggest cause first. */
  reasons: readonly PriceReason[]
  shares: number
  /** Shares that no trader looks after. Only these can be sold here. */
  freeShares: number
  value: number
  unrealizedPnl: number
  /** Most whole shares the player can buy now. */
  maxBuy: number
}

export function getHudView(state: GameState): HudView {
  const mods = getModifiers(state)
  const { firm } = state.accounts
  let dividendsPerMinute = 0
  for (const def of getMarket(state).assets) {
    const shares = firm.holdings[def.id]?.shares ?? 0
    const value = shares * (state.assets[def.id]?.price ?? 0)
    dividendsPerMinute += (value * getNetYield(def, mods) * 60) / SECONDS_PER_YEAR
  }
  const upkeep = getUpkeepBreakdown(state).total
  return {
    netWorth: getAccountWorth(state, firm) - getRescueDebt(state),
    cash: firm.cash,
    dividendsPerMinute,
    overheadCoverage: upkeep > 0 ? dividendsPerMinute / upkeep : 1,
    upkeepPerMinute: upkeep,
    unpaid: firm.upkeep.unpaid,
    loan: getRescueDebt(state),
  }
}

/** The offer is null unless the firm can take the loan now. */
export function getRescueView(state: GameState): {
  offer: (RescueOffer & { repayFrom: number }) | null
} {
  const offer = getRescueOffer(state)
  return { offer: offer && { ...offer, repayFrom: RESCUE_REPAY_FROM } }
}

const SHOWN_MEMBERS = 3

/**
 * How many stocks a fund holds, which most of its money is in, and what all of them earn
 * together. A fund that rises when they fall has no such figures.
 */
function getFundContents(state: GameState, def: EtfDefinition): MarketRow['fund'] {
  const { byId } = getMarket(state)
  const parts = getFundParts(state, def.id).sort((a, b) => b.share - a.share)
  // What one dollar in the fund earns, losses included.
  let earnings = 0
  let growthAnnual = 0
  for (const { assetId, share } of parts) {
    const stock = byId.get(assetId)
    if (stock?.kind !== 'stock') continue
    const figures = getCompanyFigures(state, stock)
    earnings += (share * figures.profitAnnual) / figures.marketCap
    growthAnnual += share * figures.growthAnnual
  }
  return {
    count: def.constituents.length,
    largest: parts.slice(0, SHOWN_MEMBERS).map(({ assetId }) => getAssetLabel(state, assetId).ticker),
    figures: def.inverse ? null : { priceEarnings: earnings > 0 ? 1 / earnings : null, growthAnnual },
  }
}

export function getMarketRows(state: GameState): MarketRow[] {
  const mods = getModifiers(state)
  const { firm } = state.accounts
  return getMarket(state).assets.flatMap((def) => {
    const asset = state.assets[def.id]
    if (!asset) return []
    const holding = firm.holdings[def.id]
    const shares = holding?.shares ?? 0
    const value = shares * asset.price
    const start = asset.history[0] ?? asset.price
    return {
      def,
      price: asset.price,
      change: asset.price / start - 1,
      history: [...asset.history, asset.price],
      reasons: getPriceReasons(state, def.id),
      netYield: getNetYield(def, mods),
      company: def.kind === 'stock' ? getCompanyFigures(state, def) : null,
      fund: def.kind === 'etf' ? getFundContents(state, def) : null,
      shares,
      freeShares: getFreeHolding(state, firm, def.id)?.shares ?? 0,
      value,
      unrealizedPnl: value - (holding?.costBasis ?? 0),
      maxBuy: Math.min(
        Math.floor(getAvailableShares(state, def)),
        maxAffordableShares(asset.price, firm.cash, mods, getFloat(def)),
      ),
    }
  })
}

const getPriceEarnings = ({ company, fund }: MarketRow): number =>
  (company ?? fund?.figures)?.priceEarnings ?? Infinity

/** Orders of the market list. Funds have no size of their own, so they come last there. */
export const MARKET_SORTS: readonly {
  id: string
  label: string
  compare: (a: MarketRow, b: MarketRow) => number
}[] = [
  {
    id: 'size',
    label: 'Largest first',
    compare: (a, b) => (b.company?.marketCap ?? 0) - (a.company?.marketCap ?? 0),
  },
  { id: 'rise', label: 'Biggest rise', compare: (a, b) => b.change - a.change },
  { id: 'fall', label: 'Biggest fall', compare: (a, b) => a.change - b.change },
  { id: 'yield', label: 'Highest yield', compare: (a, b) => b.netYield - a.netYield },
  {
    id: 'cheap',
    label: 'Lowest P/E',
    compare: (a, b) => getPriceEarnings(a) - getPriceEarnings(b) || 0,
  },
  { id: 'name', label: 'Ticker', compare: (a, b) => a.def.ticker.localeCompare(b.def.ticker) },
]

export function matchesSearch({ def }: MarketRow, search: string): boolean {
  const text = search.trim().toLowerCase()
  return `${def.ticker} ${def.name}`.toLowerCase().includes(text)
}

export interface RegimeView {
  name: string
  description: string
  tone: 'up' | 'down'
  /** Null while the next shift is further away than the desk can see. */
  forecast: { name: string; tone: 'up' | 'down'; days: number } | null
  /** How far ahead the desk sees a shift, in market days. */
  leadDays: number
}

export function getRegimeView(state: GameState): RegimeView {
  const mods = getModifiers(state)
  const { name, description, tone } = getRegime(state)
  const forecast = getRegimeForecast(state, mods)
  return {
    name,
    description,
    tone,
    forecast: forecast && {
      name: forecast.regime.name,
      tone: forecast.regime.tone,
      days: forecast.ticksLeft / TICKS_PER_DAY,
    },
    leadDays: mods.macroLeadTimeTicks / TICKS_PER_DAY,
  }
}

export interface SkillView {
  label: string
  value: number
  /** 0 to 1. */
  share: number
  /** Grows fastest. */
  primary: boolean
  /** What it is good for. */
  note: string
}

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

export interface SkillTreeView {
  pointsFree: number
  pointsTotal: number
  /** The level that brings the next point. Null at the top. */
  nextPointLevel: number | null
  branches: SkillBranchView[]
  plan: SkillPlan
  /** What they would learn if nobody picks the branches. */
  usualPlan: SkillPlan
  /** Something in this person that nobody has seen yet. */
  hasHiddenLine: boolean
}

export interface SkillBranchView {
  id: string
  name: string
  description: string
  /** Set for the line that this person has found. */
  rarityName: string | null
  /** In the order they are learned. A stage with several steps is a choice between them. */
  stages: SkillStepView[][]
  /** Null while nothing in it has been learned. */
  resetCost: number | null
  canReset: boolean
}

export interface SkillStepView {
  id: string
  name: string
  description: string
  cost: number
  /** `passed`: the person took another way. */
  status: 'learned' | 'next' | 'locked' | 'passed'
  /** There are enough points for it now. */
  canLearn: boolean
  bonuses: BonusView[]
}

export interface TraderDeskView {
  /** How they trade at their skill on this assignment. */
  style: { name: string; description: string }
  closedTrades: number
  goodTrades: number
  /** What the player lets them invest. */
  budget: RuleField
  invested: number
  /** Most they may have invested now. */
  limit: number
  /** Most that they handle well. */
  handles: number
  /** The budget is more than that, so the player decides what happens with the rest. */
  choosesLimit: boolean
  stretch: boolean
  /** How much of their skill is left with the whole budget. */
  focus: number
  /** What they think about before the next order. */
  look: LookView | null
  positions: PositionView[]
  /** Result of the open positions if they were valued now. */
  openResult: number
}

export interface PositionView {
  assetId: string
  ticker: string
  value: number
  result: number
  /** Why they bought it. Null if that was never noted. */
  story: TradeStory | null
}

export interface TradeView {
  key: string
  traderId: string
  traderName: string
  actionType: 'buy' | 'sell'
  ticker: string
  shares: number
  total: number
  reason: string
  /** What a critical trade brought on top. 0 for a usual one. */
  critical: number
  /** What a contact in the industry took off the price. 0 for a usual one. */
  contact: number
  profit: number | null
  /** Who helped, and what it did. */
  parts: ContributionView[]
  /** What they had in mind. Null if nobody decided it. */
  story: TradeStory | null
  daysAgo: number
}


export interface BonusView {
  label: string
  /** Change from normal: -0.1 = 10% less. Null for `seconds`. */
  change: number | null
  seconds: number | null
  /** The system it feeds is not in the game yet. */
  dormant: boolean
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

export const ROLE_OPTIONS = Object.values(ROLES).map(({ id, plural }) => ({ id, plural }))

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

export interface AssignmentOption<Target = StaffAssignment> {
  key: string
  label: string
  assignment: Target
}

export interface AssetOptionGroup<Target = StaffAssignment> {
  label: string
  options: readonly AssignmentOption<Target>[]
}
export type RuleTargetGroups = readonly AssetOptionGroup<RuleTarget>[]

/** Built once for each version of the listings, like `getMarket`. */
const assignmentOptions = new WeakMap<GameState['listings'], readonly AssetOptionGroup[]>()

/** Everything a person can be assigned to. The key identifies it in a form. */
function getAssignmentOptions(state: GameState): readonly AssetOptionGroup[] {
  const known = assignmentOptions.get(state.listings)
  if (known) return known
  const groups = new Map<string, AssignmentOption[]>()
  for (const assignment of getAssignments(state)) {
    const label = getAssignmentGroup(state, assignment)
    const option = {
      key: getAssignmentKey(assignment),
      label: getOptionLabel(state, assignment),
      assignment,
    }
    groups.set(label, [...(groups.get(label) ?? []), option])
  }
  const options = [...groups].map(([label, entries]) => ({ label, options: entries }))
  assignmentOptions.set(state.listings, options)
  return options
}

function getAssignmentGroup(state: GameState, assignment: StaffAssignment): string {
  switch (assignment.scope) {
    case 'macro':
      return 'Everything'
    case 'sector':
      return 'A whole industry'
    case 'ticker':
      return getMarket(state).byId.get(assignment.assetId)?.sector ?? 'Other'
  }
}

/** Tickers alone say little in a long list. */
function getOptionLabel(state: GameState, assignment: StaffAssignment): string {
  if (assignment.scope !== 'ticker') return getAssignmentLabel(state, assignment)
  const { ticker, name } = getAssetLabel(state, assignment.assetId)
  return `${ticker}, ${name}`
}

/** Finds the choice again that a form gives back. */
export const findAssetOption = <Target,>(
  groups: readonly AssetOptionGroup<Target>[],
  key: string,
): AssignmentOption<Target> | undefined =>
  groups.flatMap(({ options }) => options).find((option) => option.key === key)

function getAssignmentKey(assignment: StaffAssignment): string {
  switch (assignment.scope) {
    case 'macro':
      return 'macro'
    case 'sector':
      return `sector:${assignment.sector}`
    case 'ticker':
      return `ticker:${assignment.assetId}`
  }
}

function getAssignmentLabel(state: GameState, assignment: StaffAssignment): string {
  switch (assignment.scope) {
    case 'macro':
      return 'Whole portfolio'
    case 'sector':
      return assignment.sector
    case 'ticker':
      return getAssetLabel(state, assignment.assetId).ticker
  }
}

export const getTradeView = (state: GameState, trade: DeskTrade): TradeView => ({
  key: `${trade.tick}:${trade.traderId}:${trade.actionType}:${trade.assetId}`,
  traderId: trade.traderId,
  traderName: trade.traderName,
  actionType: trade.actionType,
  ticker: getAssetLabel(state, trade.assetId).ticker,
  shares: trade.shares,
  total: trade.total,
  reason: getReasonLabel(trade),
  critical: trade.critical ?? 0,
  contact: trade.contact ?? 0,
  profit: trade.profit,
  parts: viewContributions(trade.parts ?? [], trade.traderName),
  story: getTradeStory(trade),
  daysAgo: Math.floor((state.tick - trade.tick) / TICKS_PER_DAY),
})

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

function getSkillViews(person: StaffCandidate | StaffMember): SkillView[] {
  const primary = ARCHETYPES_BY_ID.get(person.archetypeId)?.primarySkill
  return (Object.entries(person.skills) as [keyof typeof SKILL_LABELS, number][]).map(
    ([skill, value]) => ({
      label: SKILL_LABELS[skill],
      value,
      share: value / MAX_SKILL,
      primary: skill === primary,
      note: SKILL_NOTES[skill],
    }),
  )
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

const PERCENT_RANGE: NumberRange = { min: 0, max: 100, step: 1 }

/** With one digit, so that a share never shows the crumbs of a division. */
const toPercent = (share: number): number => Math.round(share * 1_000) / 10

export interface ReserveView {
  accountId: AccountId
  unit: CashReserve['unit']
  field: RuleField
  /** The reserve of today in each unit, for changing it. */
  inUnit: Record<CashReserve['unit'], CashReserve>
  target: number
  kept: number
  investable: number
  /** Dividends buy more of the same shares. */
  reinvests: boolean
}

export function getReserveView(state: GameState, account: AccountState): ReserveView {
  const { unit, size } = account.reserve
  const { cushion, target, kept, cash, targetPercent } = getInvestable(state, account)
  return {
    accountId: account.id,
    reinvests: account.reinvestsDividends,
    unit,
    field: {
      label: 'Keep in reserve',
      value: size,
      unit,
      ...(unit === 'percent' ? PERCENT_RANGE : { min: 0, max: 1_000_000_000, step: 100 }),
    },
    inUnit: {
      percent: { unit: 'percent', size: Math.round(targetPercent) },
      money: { unit: 'money', size: Math.round(cushion) },
    },
    target,
    kept,
    investable: cash,
  }
}

export function getTraderDeskView(state: GameState, trader: StaffMember): TraderDeskView {
  const { invested, limit, handles, allowed, focus } = getTraderBudget(state, trader)
  const positions = getPositions(state, trader).map((position) => {
    const { assetId, shares, costBasis } = position
    const value = shares * (state.assets[assetId]?.price ?? 0)
    const story = getPositionStory(position)
    return { assetId, ticker: getAssetLabel(state, assetId).ticker, value, result: value - costBasis, story }
  })
  return {
    style: getTraderStyle(trader),
    look: getLookView(state, trader.id),
    closedTrades: trader.record.closedTrades,
    goodTrades: trader.record.goodTrades,
    budget: {
      label: 'May invest',
      value: toPercent(trader.mandate.budgetShare),
      unit: 'percent',
      ...PERCENT_RANGE,
    },
    invested,
    limit,
    handles,
    choosesLimit: allowed > handles,
    stretch: trader.mandate.stretch === true,
    focus,
    positions,
    openResult: positions.reduce((sum, { result }) => sum + result, 0),
  }
}

/** The tree of anyone who can learn. `cash` and `priceOf` are for resets. */
export function getSkillTreeView(
  member: Learner,
  cash: number,
  priceOf: (branch: SkillBranch) => number,
): SkillTreeView {
  const { free, total } = getSkillPoints(member)
  const line = findLine(member)
  return {
    pointsFree: free,
    pointsTotal: total,
    nextPointLevel: getNextPointLevel(member.level),
    plan: member.skillPlan,
    usualPlan: getUsualPlan(member),
    hasHiddenLine: canFindLine(member),
    branches: getOwnBranches(member).map((branch) => {
      const next = getNextSteps(member, branch)
      const resetCost = getPointsIn(member, branch) > 0 ? priceOf(branch) : null
      return {
        id: branch.id,
        name: branch.name,
        description: branch.description,
        rarityName: line?.id === branch.id ? TRAIT_RARITIES[line.rarity].name : null,
        resetCost,
        canReset: resetCost !== null && resetCost <= cash,
        stages: getStages(branch).map((stage) => {
          const isDone = stage.some((step) => hasLearned(member, step))
          return stage.map((step) => {
            const isNext = next.includes(step)
            const open = isNext ? 'next' : isDone ? 'passed' : 'locked'
            return {
              id: step.id,
              name: step.name,
              description: step.description,
              cost: step.cost,
              status: hasLearned(member, step) ? 'learned' : open,
              canLearn: isNext && step.cost <= free,
              bonuses: getPerkBonuses(step),
            }
          })
        }),
      }
    }),
  }
}

/** A perk that a person was born with. */
export interface TraitView {
  id: string
  name: string
  description: string
  rarity: TraitRarity
  rarityName: string
  /** It is made for another job, and does nothing in this one. */
  isIdle: boolean
  bonuses: BonusView[]
}

/** What the player knows about a person, and what somebody thinks is still hidden. */
export interface TraitsView {
  traits: TraitView[]
  /** From 0 for a stranger to 1. */
  known: number
  opinion: string | null
}

function getOpinionText(state: GameState, id: string): string | null {
  const opinion = state.insight.opinions[id]
  if (!opinion || getInsightShare(state, id) >= 1) return null
  const { by, worth } = opinion
  if (worth < -CLEAR_OPINION) return `${by} thinks there is something bad they do not say.`
  if (worth > CLEAR_OPINION) return `${by} thinks they are better than they say.`
  return `${by} thinks there is nothing special left to find.`
}

/** How far someone can grow, as far as the player can tell. */
export interface PotentialView extends PotentialGuess {
  /** The ranks that are still possible, the lowest first. */
  ranks: PotentialRank[]
  /** What somebody who knows people says. They can be wrong. */
  opinion: { by: string; rank: PotentialRank } | null
}

/** What somebody with this skill is called in their job. */
const getRankName = (member: StaffMember): string =>
  member.role === 'trader' ? getTraderStyle(member).name : getSkillRank(getEffectiveness(member) * MAX_SKILL).name

export function getPotentialView(
  state: GameState,
  id: string,
  person: Parameters<typeof getPotentialGuess>[0],
): PotentialView | null {
  const guess = getPotentialGuess(person, getPotentialShare(state, id))
  if (!guess) return null
  const { low, high, reached } = guess
  const ranks = POTENTIAL_RANKS.slice(
    POTENTIAL_RANKS.indexOf(getPotentialRank(low)),
    POTENTIAL_RANKS.indexOf(getPotentialRank(high)) + 1,
  )
  const opinion = state.insight.opinions[id]
  // Nobody insists on what everyone can see is wrong.
  const said = opinion?.limit !== undefined && ranks.length > 1 ? Math.min(high, Math.max(low, opinion.limit)) : null
  return {
    low,
    high,
    reached,
    ranks,
    opinion: opinion && said !== null ? { by: opinion.by, rank: getPotentialRank(said) } : null,
  }
}

export const getTraitsView = (state: GameState, person: Born): TraitsView => ({
  traits: getTraitViews(person, getInsight(state, person.id)),
  // Whoever has no traits, such as the team of a CEO, has no secrets.
  known: getPossibleTraits(person.role).length > 0 ? getInsightShare(state, person.id) : 1,
  opinion: getOpinionText(state, person.id),
})

const getTraitViews = (person: Born, days: number): TraitView[] =>
  getKnownTraits(person, days).map((trait) => ({
    id: trait.id,
    name: trait.name,
    description: trait.description,
    rarity: trait.rarity,
    rarityName: TRAIT_RARITIES[trait.rarity].name,
    isIdle: trait.roles !== undefined && !trait.roles.includes(person.role),
    bonuses: getPerkBonuses(trait),
  }))

/** Personal items: those the person has, and how far they are with the others. */
export interface ItemsView {
  /** Names of the items in use. */
  inUse: string[]
  slots: number
  /** The level that brings another place. Null when there is none. */
  nextSlotLevel: number | null
  items: ItemView[]
}

export interface ItemView {
  id: string
  name: string
  description: string
  rarity: Rarity
  rarityName: string
  /** What only its owner can do. */
  ability: string | null
  bonuses: BonusView[]
  status: 'inUse' | 'stored' | 'locked'
  /** What to do for it, and how much of it is done. */
  task: string
  count: number
  goal: number
}

export function getItemsView(member: ItemOwner): ItemsView {
  return {
    inUse: getItemsInUse(member).flatMap((id) => ITEMS_BY_ID.get(id)?.name ?? []),
    slots: getItemSlots(member.role, member.level),
    nextSlotLevel: getNextSlotLevel(member.role, member.level),
    items: getPossibleItems(member.role).map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      rarity: item.rarity,
      rarityName: item.isUnique ? `${RARITIES[item.rarity].name}, the only one` : RARITIES[item.rarity].name,
      ability: item.ability ? ABILITIES[item.ability].description : null,
      bonuses: getPerkBonuses(item),
      status: isInUse(member, item.id) ? 'inUse' : member.items.includes(item.id) ? 'stored' : 'locked',
      task: FEATS[item.feat].label,
      count: Math.min(item.goal, member.feats[item.feat] ?? 0),
      goal: item.goal,
    })),
  }
}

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

/** Every bonus the UI shows, in order. Dormant ones feed systems not in the game yet. */
export const BONUS_INFO: readonly {
  key: keyof GameModifiers
  label: string
  inSeconds?: boolean
  /** A plain sum instead of a factor. */
  isOffset?: boolean
  isLessBetter?: boolean
  dormant?: boolean
}[] = [
  { key: 'slippageMult', label: 'Slippage', isLessBetter: true },
  { key: 'feeMult', label: 'Fees', isLessBetter: true },
  { key: 'dividendYieldMult', label: 'Dividends' },
  { key: 'traderXpMult', label: 'Trader XP' },
  { key: 'analystXpMult', label: 'Analyst XP' },
  { key: 'burnoutRateMult', label: 'Burnout speed', isLessBetter: true },
  { key: 'moraleOffset', label: 'Morale', isOffset: true },
  { key: 'automationTickSpeedMult', label: 'Automation speed' },
  { key: 'macroLeadTimeTicks', label: 'Macro warning', inSeconds: true },
]

/** Bonuses for one person, in the order the UI shows them. */
const PERSON_BONUS_LABELS: Readonly<Record<keyof PersonModifiers, string>> = {
  outputMult: 'Output',
  bookLimitMult: 'Money handled well',
  positionShareMult: 'Size per idea',
  temptationMult: 'Falls for hype',
  researchMult: 'Help for traders',
  cautionMult: 'Worry about large trades',
  stopDaysMult: 'Length of a stop',
  cleaningMult: 'Work per cleaner',
  slipMult: 'Lost by clumsy orders',
  lookMult: 'Time to study a trade',
  newsMult: 'Sense for news',
  scoutMult: 'Eye for hidden gems',
  momentMult: 'Special moments',
  teachingMult: 'Help for a student',
  insightMult: 'Found out per talk',
  macroFocusMult: 'On the whole portfolio',
  sectorFocusMult: 'On a sector',
  tickerFocusMult: 'On one ticker',
  xpMult: 'Own XP',
  burnoutRateMult: 'Own burnout speed',
  salaryMult: 'Salary',
}

/** Bonuses for a factory, in the order the UI shows them. */
export const FACTORY_BONUS_LABELS: Readonly<Record<keyof FactoryModifiers, string>> = {
  growthMult: 'Growth it can take',
  wordOfMouthMult: 'New customers',
  buildTimeMult: 'Time to build',
  sideJobMult: 'Skill in vacant jobs',
  workMult: 'Work per person',
  lineOutputMult: 'Output per line',
  lineUpkeepMult: 'Upkeep of lines',
  siteUpkeepMult: 'Upkeep of sites',
  keySalaryMult: 'Wages of key people',
  trainedHiresMult: 'Trained new people',
  hireCostMult: 'Cost of hiring and firing',
  workerWageMult: 'Wages of workers',
  coursePriceMult: 'Price of courses',
  trainedOutputMult: 'Work per trained person',
  freightNeedMult: 'Trucks needed',
  researchPriceMult: 'Cost of research',
  catchUpPriceMult: 'Cost of catching up',
}

/** Bonuses for a subsidiary, in the order the UI shows them. */
export const COMPANY_BONUS_LABELS: Readonly<Record<keyof CompanyModifiers, string>> = {
  costMult: 'Costs',
  growthMult: 'Growth it can take',
  researchPriceMult: 'Cost of research',
  supplyMult: 'What you save on its goods',
  teamSkillMult: 'Skill of people found',
  teamWageMult: 'Wages of the team',
}

export const getFactoryBonuses = (modifiers: Partial<FactoryModifiers>): BonusView[] =>
  (Object.keys(FACTORY_BONUS_LABELS) as (keyof FactoryModifiers)[]).flatMap((key) => {
    const value = modifiers[key]
    if (value === undefined) return []
    return { label: FACTORY_BONUS_LABELS[key], change: value - 1, seconds: null, dormant: false }
  })

/** Everything a perk does: for the person, the firm, the factory and the subsidiary. */
function getPerkBonuses(perk: Perk): BonusView[] {
  const { modifiers, firmModifiers = {}, factoryModifiers = {}, companyModifiers = {} } = perk
  const company = (Object.keys(COMPANY_BONUS_LABELS) as (keyof CompanyModifiers)[]).flatMap((key) => {
    const value = companyModifiers[key]
    if (value === undefined) return []
    return { label: COMPANY_BONUS_LABELS[key], change: value - 1, seconds: null, dormant: false }
  })
  const factory = getFactoryBonuses(factoryModifiers)
  const own = (Object.keys(PERSON_BONUS_LABELS) as (keyof PersonModifiers)[]).flatMap((key) => {
    const value = modifiers[key]
    if (value === undefined) return []
    return { label: PERSON_BONUS_LABELS[key], change: value - 1, seconds: null, dormant: false }
  })
  const firm = getBonusViews(firmModifiers).map((bonus) => ({ ...bonus, label: `Firm: ${bonus.label}` }))
  return [...company, ...factory, ...own, ...firm]
}

/** Skips the bonuses that `mods` does not name. */
export function getBonusViews(mods: Partial<GameModifiers>): BonusView[] {
  return BONUS_INFO.flatMap(({ key, label, inSeconds = false, isOffset = false, dormant = false }) => {
    const value = mods[key]
    if (value === undefined) return []
    return {
      label,
      change: inSeconds ? null : isOffset ? value : value - 1,
      seconds: inSeconds ? value / TICKS_PER_SECOND : null,
      dormant,
    }
  })
}

export interface OfficeTierView {
  id: string
  name: string
  description: string
  spriteId: string
  cost: number
  rentPerMinute: number
  staffSlots: number
  equipmentSlots: number
  bonuses: BonusView[]
  status: 'past' | 'current' | 'next' | 'later'
}

export interface OfficeUpgradeView {
  cost: number
  canUpgrade: boolean
  blockedReason: string | null
  /** Running costs and coverage if the player moved now. */
  upkeepPerMinute: number
  overheadCoverage: number
}

export interface OfficeDowngradeView {
  name: string
  refund: number
  canMove: boolean
  blockedReason: string | null
  /** Pieces of gear that lose their slot. */
  toStorage: number
  /** Running costs if the player moved now. */
  upkeepPerMinute: number
}

export interface EquipmentView {
  id: string
  name: string
  description: string
  spriteId: string
  slots: number
  /** 0 when not owned. */
  level: number
  maxLevel: number
  installed: boolean
  /** Whether there is room to install it now. */
  fits: boolean
  /** Of the current level. Empty and 0 when not owned. */
  bonuses: BonusView[]
  upkeepPerMinute: number
  resaleValue: number
  /** Null at the top level. */
  next: {
    level: number
    cost: number
    upkeepPerMinute: number
    bonuses: BonusView[]
    canBuy: boolean
  } | null
}

export interface BonusRow {
  label: string
  dormant: boolean
  staff: BonusView
  office: BonusView
  equipment: BonusView
  total: BonusView
}

export interface SeatView {
  key: string
  names: [string, string]
  /** 0 to 1: how well they know each other's way of working. */
  closeness: number
  effects: string[]
}

export interface OfficeTabView {
  current: OfficeTierView
  tiers: OfficeTierView[]
  /** Null in the best office. */
  upgrade: OfficeUpgradeView | null
  /** Null in the first office. */
  downgrade: OfficeDowngradeView | null
  seats: SlotUsage
  slots: SlotUsage
  /** 0 to 1. */
  cleanliness: number
  cleaners: number
  /** Someone decides about cleaners. */
  hasOfficeManager: boolean
  /** Who sits together, and what it brings now. */
  seating: SeatView[]
  installed: { id: string; name: string; slots: number }[]
  equipment: EquipmentView[]
  upkeep: UpkeepBreakdown
  dividendsPerMinute: number
  overheadCoverage: number
  bonusRows: BonusRow[]
}

export function getOfficeTabView(state: GameState): OfficeTabView {
  const hud = getHudView(state)
  const slots = getSlotUsage(state)
  const currentIndex = OFFICE_TIERS.indexOf(getOfficeTier(state))
  const tiers = OFFICE_TIERS.map((tier, index) => getTierView(tier, index - currentIndex))
  const equipment = onlyOn('equipment', EQUIPMENT).map((item) => getEquipmentView(state, item, slots))
  return {
    current: getTierView(getOfficeTier(state), 0),
    tiers,
    upgrade: getUpgradeView(state),
    downgrade: getDowngradeView(state),
    seats: { used: countSeatedStaff(state), total: getStaffSlots(state) },
    slots,
    cleanliness: state.office.housekeeping.cleanliness,
    cleaners: state.office.housekeeping.cleaners,
    hasOfficeManager: getOfficeManager(state) !== undefined,
    seating: getSeating(state),
    installed: equipment.filter((item) => item.installed),
    equipment,
    upkeep: getUpkeepBreakdown(state),
    dividendsPerMinute: hud.dividendsPerMinute,
    overheadCoverage: hud.overheadCoverage,
    bonusRows: getBonusRows(state),
  }
}

function getSeating(state: GameState): SeatView[] {
  if (!isFeatureOn('seating')) return []
  return state.office.seats.flatMap((pair) => {
    const [a, b] = pair.ids.map((id) => state.staff.find((member) => member.id === id))
    if (!a || !b) return []
    const effects = [a, b].flatMap((member) => {
      const other = member === a ? b : a
      const xp = getSeatXp(state, member) - 1
      const help = canDo(member, 'advise') && canDo(other, 'trade') && member.accountId === other.accountId
      const research = help ? getSeatResearch(state, member.id, other.id) - 1 : 0
      return [
        ...(xp > 0 ? [`${member.name} learns ${toPercent(xp)}% faster`] : []),
        ...(research > 0 ? [`${member.name} helps ${other.name} ${toPercent(research)}% more`] : []),
      ]
    })
    return [{ key: pair.ids.join(':'), names: [a.name, b.name], closeness: getCloseness(pair, state.tick), effects }]
  })
}

function getTierView(tier: OfficeTier, offset: number): OfficeTierView {
  const { modifiers, ...rest } = tier
  let status: OfficeTierView['status'] = offset < 0 ? 'past' : 'later'
  if (offset === 0) status = 'current'
  if (offset === 1) status = 'next'
  return { ...rest, bonuses: getBonusViews(modifiers ?? {}), status }
}

function getUpgradeView(state: GameState): OfficeUpgradeView | null {
  const next = getNextOfficeTier(state)
  if (!next) return null
  const after = getHudView({ ...state, office: { ...state.office, tierId: next.id } })
  const canUpgrade = state.accounts.firm.cash >= next.cost
  return {
    cost: next.cost,
    canUpgrade,
    blockedReason: canUpgrade ? null : 'Not enough cash',
    upkeepPerMinute: after.upkeepPerMinute,
    overheadCoverage: after.overheadCoverage,
  }
}

function getDowngradeView(state: GameState): OfficeDowngradeView | null {
  const previous = getPreviousOfficeTier(state)
  if (!previous) return null
  const installedIds = getFittingGear(state, previous)
  const tooMany = countTooMany(state, previous)
  const after = { ...state, office: { ...state.office, tierId: previous.id, installedIds } }
  return {
    name: previous.name,
    refund: getOfficeRefund(state),
    canMove: tooMany === 0,
    blockedReason:
      tooMany === 0
        ? null
        : `${tooMany} of your team must leave first. It has ${previous.staffSlots} seats.`,
    toStorage: state.office.installedIds.length - installedIds.length,
    upkeepPerMinute: getUpkeepBreakdown(after).total,
  }
}

function getEquipmentView(state: GameState, item: EquipmentItem, slots: SlotUsage): EquipmentView {
  const level = getOwnedLevel(state, item.id)
  const current = item.levels[level - 1]
  const next = item.levels[level]
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    spriteId: item.spriteId,
    slots: item.slots,
    level,
    maxLevel: item.levels.length,
    installed: isInstalled(state, item.id),
    fits: slots.used + item.slots <= slots.total,
    bonuses: getBonusViews(current?.modifiers ?? {}),
    upkeepPerMinute: current?.upkeepPerMinute ?? 0,
    resaleValue: getResaleValue(item, level),
    next: next
      ? {
          level: level + 1,
          cost: next.cost,
          upkeepPerMinute: next.upkeepPerMinute,
          bonuses: getBonusViews(next.modifiers),
          canBuy: state.accounts.firm.cash >= next.cost,
        }
      : null,
  }
}

function getBonusRows(state: GameState): BonusRow[] {
  const staff = getBonusViews(getSourceModifiers(state, 'staff', 'closeTeam'))
  const office = getBonusViews(getSourceModifiers(state, 'office'))
  const equipment = getBonusViews(getSourceModifiers(state, 'equipment'))
  return getBonusViews(getModifiers(state)).flatMap((total, i) => {
    const [fromStaff, fromOffice, fromEquipment] = [staff[i], office[i], equipment[i]]
    if (!fromStaff || !fromOffice || !fromEquipment) return []
    return {
      label: total.label,
      dormant: total.dormant,
      staff: fromStaff,
      office: fromOffice,
      equipment: fromEquipment,
      total,
    }
  })
}

export type RuleStatus =
  | { kind: 'off' | 'done' | 'ready' }
  | { kind: 'cooldown'; days: number }
  | { kind: 'watching'; reading: number | null; unit: RuleUnit }
  | { kind: 'blocked'; reason: string }

export interface RuleField extends NumberRange {
  label: string
  value: number
  unit: RuleUnit
}

export interface RuleView {
  id: string
  name: string
  priority: number
  enabled: boolean
  isFirst: boolean
  isLast: boolean
  status: RuleStatus
  targetKey: string
  /** Null for rules that do not wait for a regime. */
  regimeId: string | null
  threshold: RuleField
  actionType: RuleActionType
  actions: RuleActionType[]
  sizingMode: RuleSizingMode
  sizingOptions: { mode: RuleSizingMode; label: string }[]
  /** Null when the sizing mode needs no number. */
  size: RuleField | null
  cooldown: RuleField
  runs: number
}

export interface ExecutionView {
  key: string
  ruleName: string
  actionType: RuleActionType
  ticker: string
  shares: number
  total: number
  costs: number
  early: boolean
  /** Whose trade it was. Null for shares that nobody looked after. */
  traderName: string | null
  daysAgo: number
}

export interface AutomationTabView {
  rules: RuleView[]
  targetOptions: Record<RuleActionType, RuleTargetGroups>
  maxRules: number
  checkIntervalDays: number
  /** Waiting for a sweep rule. Null when no such rule is on. */
  dividendCash: number | null
  executions: ExecutionView[]
}

const getTargetKey = (target: RuleTarget): string =>
  target.scope === 'trader' ? `trader:${target.traderId}` : getAssignmentKey(target)

/** The last list for each version of the listings, and for which traders it was made. */
const sellTargets = new WeakMap<RuleTargetGroups, { traders: string; groups: RuleTargetGroups }>()

/**
 * What a rule can trade. Selling can also be for the trades of one trader. The lists stay
 * the same until a stock or a trader joins or leaves, so they are not drawn again and again.
 */
function getTargetOptions(state: GameState): Record<RuleActionType, RuleTargetGroups> {
  const buy = getAssignmentOptions(state)
  const team = state.staff.filter((member) => canDo(member, 'trade') && member.accountId === FIRM_ID)
  const traders = team.map(({ id, name }) => `${id}:${name}`).join()
  const known = sellTargets.get(buy)
  if (known?.traders === traders) return { buy, sell: known.groups }
  const options = team.map(({ id, name }) => {
    const target: RuleTarget = { scope: 'trader', traderId: id }
    return { key: getTargetKey(target), label: name, assignment: target }
  })
  const groups = options.length > 0 ? [{ label: 'Trades of one person', options }, ...buy] : buy
  sellTargets.set(buy, { traders, groups })
  return { buy, sell: groups }
}

export const REGIME_OPTIONS = REGIMES.map(({ id, name }) => ({ id, name }))
export const TEMPLATE_OPTIONS = RULE_TEMPLATES.map(({ id, name, description }) => ({
  id,
  name,
  description,
}))

export const daysToTicks = (days: number) => Math.round(days * TICKS_PER_DAY)

export function getAutomationTabView(state: GameState): AutomationTabView {
  const mods = getModifiers(state)
  const { rules, log } = state.automation
  return {
    rules: rules.map((rule) => getRuleView(state, rule, mods)),
    targetOptions: getTargetOptions(state),
    maxRules: MAX_AUTOMATION_RULES,
    checkIntervalDays: getCheckIntervalDays(mods),
    dividendCash: isSweeping(state, FIRM_ID) ? state.accounts.firm.sweepableDividends : null,
    executions: log.map((entry) => ({
      key: `${entry.tick}:${entry.ruleId}:${entry.assetId}:${entry.traderName}`,
      ruleName: getRuleName(entry),
      actionType: entry.actionType,
      ticker: getAssetLabel(state, entry.assetId).ticker,
      shares: entry.shares,
      total: entry.total,
      costs: entry.costs,
      early: entry.early,
      traderName: entry.traderName ?? null,
      daysAgo: Math.floor((state.tick - entry.tick) / TICKS_PER_DAY),
    })),
  }
}

function getRuleView(state: GameState, rule: AutomationRule, mods: GameModifiers): RuleView {
  const trigger = TRIGGERS[rule.triggerType]
  const sizing = SIZING_MODES[rule.sizingMode]
  return {
    id: rule.id,
    name: getRuleName(rule),
    priority: rule.priority,
    enabled: rule.enabled,
    isFirst: rule.priority === 1,
    isLast: rule.priority === state.automation.rules.length,
    status: getRuleStatus(state, rule, mods),
    targetKey: getTargetKey(rule.target),
    regimeId: rule.triggerType === 'regime' ? rule.regimeId : null,
    threshold: {
      ...trigger.threshold,
      label: trigger.label,
      value: rule.threshold,
      unit: trigger.unit,
    },
    actionType: rule.actionType,
    actions: Object.keys(trigger.names) as RuleActionType[],
    sizingMode: rule.sizingMode,
    sizingOptions: trigger.sizingModes.map((mode) => ({
      mode,
      label: SIZING_MODES[mode].labels[rule.actionType],
    })),
    size: sizing.size && { ...sizing.size, label: 'Size', value: rule.size },
    cooldown: {
      label: 'Cooldown',
      value: rule.cooldownTicks / TICKS_PER_DAY,
      unit: 'days',
      min: 0,
      max: MAX_RULE_COOLDOWN_TICKS / TICKS_PER_DAY,
      step: 1,
    },
    runs: rule.runs,
  }
}

function getRuleStatus(state: GameState, rule: AutomationRule, mods: GameModifiers): RuleStatus {
  const plan = planRule(state, rule, mods)
  switch (plan.status) {
    case 'cooldown':
      return { kind: 'cooldown', days: plan.ticksLeft / TICKS_PER_DAY }
    case 'watching':
      return { kind: 'watching', reading: plan.reading, unit: TRIGGERS[rule.triggerType].unit }
    case 'blocked':
      return { kind: 'blocked', reason: plan.reason }
    default:
      return { kind: plan.status }
  }
}
