import { ASSETS } from '../data/assets'
import {
  BURNOUT_WARNING_LEVEL,
  MAX_SKILL,
  MAX_STAFF_LEVEL,
  SECONDS_PER_YEAR,
  TICKS_PER_DAY,
  TICKS_PER_SECOND,
} from '../data/config'
import { ARCHETYPES_BY_ID, SKILL_LABELS, STAFF_CANDIDATES } from '../data/staff'
import type {
  AssetDefinition,
  GameModifiers,
  GameState,
  StaffAssignment,
  StaffCandidate,
  StaffMember,
  StaffRole,
} from '../types/game'
import type { SpriteStateKey } from '../types/sprites'
import { getBookLimit, planDesk } from './desk'
import { getNetYield } from './dividends'
import { getModifiers } from './modifiers'
import { getStaffSlots, getXpToNextLevel, isWorking } from './staffMember'
import { maxAffordableShares } from './trading'
import { getUpkeepPerMinute } from './upkeep'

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
}

export interface MarketRow {
  def: AssetDefinition
  price: number
  /** Change across the sparkline's window. 0.05 = +5%. */
  change: number
  history: readonly number[]
  netYield: number
  dripEnabled: boolean
  shares: number
  value: number
  unrealizedPnl: number
  /** Most whole shares the player can buy now. */
  maxBuy: number
}

export function getHudView(state: GameState): HudView {
  const mods = getModifiers(state)
  let holdingsValue = 0
  let dividendsPerMinute = 0
  for (const def of ASSETS) {
    const shares = state.holdings[def.id]?.shares ?? 0
    const value = shares * (state.assets[def.id]?.price ?? 0)
    holdingsValue += value
    dividendsPerMinute += (value * getNetYield(def, mods) * 60) / SECONDS_PER_YEAR
  }
  const upkeep = getUpkeepPerMinute(state, mods)
  return {
    netWorth: state.cash + holdingsValue - state.upkeep.unpaid,
    cash: state.cash,
    dividendsPerMinute,
    overheadCoverage: upkeep > 0 ? dividendsPerMinute / upkeep : 1,
    upkeepPerMinute: upkeep,
    unpaid: state.upkeep.unpaid,
  }
}

export function getMarketRows(state: GameState): MarketRow[] {
  const mods = getModifiers(state)
  return ASSETS.flatMap((def) => {
    const asset = state.assets[def.id]
    if (!asset) return []
    const holding = state.holdings[def.id]
    const shares = holding?.shares ?? 0
    const value = shares * asset.price
    const start = asset.history[0] ?? asset.price
    return {
      def,
      price: asset.price,
      change: asset.price / start - 1,
      history: [...asset.history, asset.price],
      netYield: getNetYield(def, mods),
      dripEnabled: asset.dripEnabled,
      shares,
      value,
      unrealizedPnl: value - (holding?.costBasis ?? 0),
      maxBuy: maxAffordableShares(asset.price, state.cash, mods),
    }
  })
}

export interface SkillView {
  label: string
  value: number
  /** 0 to 1. */
  share: number
  /** Grows fastest. */
  primary: boolean
}

export interface CandidateView {
  id: string
  name: string
  role: StaffRole
  title: string
  description: string
  spriteId: string
  skills: SkillView[]
  hireCost: number
  salaryPerMinute: number
  canHire: boolean
  /** Why hiring is not possible now. */
  blockedReason: string | null
}

export type StaffStatus = 'working' | 'resting' | 'burnedOut'

export interface StaffView {
  id: string
  name: string
  role: StaffRole
  title: string
  spriteId: string
  spriteState: SpriteStateKey
  status: StaffStatus
  level: number
  /** Progress to the next level, 0 to 1. Null at the top level. */
  xpShare: number | null
  skills: SkillView[]
  morale: number
  burnout: number
  burnoutWarning: boolean
  assignmentKey: string
  salaryPerMinute: number
  /** Traders only: portfolio value worked now, and the most they can work. */
  book: { value: number; limit: number } | null
  /** Expected at 1x after trading costs, before salary. */
  alphaPerMinute: number
  /** Lifetime alpha after trading costs. */
  netAlpha: number
  tradingCosts: number
  salaryTotal: number
  /** Net alpha less salary. */
  contribution: number
}

export interface TeamBonus {
  label: string
  /** Change from normal: -0.1 = 10% less. Null for `seconds`. */
  change: number | null
  seconds: number | null
  /** The system it feeds is not in the game yet. */
  dormant: boolean
}

export interface StaffTabView {
  members: StaffView[]
  candidates: CandidateView[]
  slots: number
  salariesPerMinute: number
  alphaPerMinute: number
  bonuses: TeamBonus[]
  paidFromDividends: number
  paidFromCash: number
}

export interface AssignmentOption {
  key: string
  label: string
  assignment: StaffAssignment
}

/** Everything a person can be assigned to. The key identifies it in a form. */
export const ASSIGNMENT_OPTIONS: readonly AssignmentOption[] = [
  { scope: 'macro' } as const,
  ...[...new Set(ASSETS.map((def) => def.sector))].map((sector) => ({
    scope: 'sector' as const,
    sector,
  })),
  ...ASSETS.map((def) => ({ scope: 'ticker' as const, assetId: def.id })),
].map((assignment) => ({
  key: getAssignmentKey(assignment),
  label: getAssignmentLabel(assignment),
  assignment,
}))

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

function getAssignmentLabel(assignment: StaffAssignment): string {
  switch (assignment.scope) {
    case 'macro':
      return 'Whole portfolio'
    case 'sector':
      return assignment.sector
    case 'ticker':
      return ASSETS.find((def) => def.id === assignment.assetId)?.ticker ?? assignment.assetId
  }
}

export function getStaffTabView(state: GameState): StaffTabView {
  const mods = getModifiers(state)
  const alphaPerDay = new Map<string, number>()
  const books = new Map<string, number>()
  for (const trade of planDesk(state, mods)) {
    books.set(trade.traderId, trade.book)
    alphaPerDay.set(trade.traderId, trade.expectedGross - trade.costs.fee - trade.costs.slippage)
    for (const { analystId, amount } of trade.research) {
      alphaPerDay.set(analystId, (alphaPerDay.get(analystId) ?? 0) + amount)
    }
  }
  const daysPerMinute = (60 * TICKS_PER_SECOND) / TICKS_PER_DAY
  const members = state.staff.map((member) =>
    getStaffView(
      member,
      (alphaPerDay.get(member.id) ?? 0) * daysPerMinute,
      books.get(member.id) ?? 0,
    ),
  )
  const slots = getStaffSlots(state)
  const hired = new Set(state.staff.map((member) => member.id))

  return {
    members,
    candidates: STAFF_CANDIDATES.filter((candidate) => !hired.has(candidate.id)).map((candidate) =>
      getCandidateView(candidate, state.cash, hired.size < slots),
    ),
    slots,
    salariesPerMinute: members.reduce((sum, member) => sum + member.salaryPerMinute, 0),
    alphaPerMinute: members.reduce((sum, member) => sum + member.alphaPerMinute, 0),
    bonuses: getTeamBonuses(mods),
    paidFromDividends: state.upkeep.paidFromDividends,
    paidFromCash: state.upkeep.paidFromCash,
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
    }),
  )
}

function getCandidateView(candidate: StaffCandidate, cash: number, hasDesk: boolean): CandidateView {
  const archetype = ARCHETYPES_BY_ID.get(candidate.archetypeId)
  let blockedReason: string | null = null
  if (!hasDesk) blockedReason = 'No free desk'
  else if (cash < candidate.hireCost) blockedReason = 'Not enough cash'
  return {
    id: candidate.id,
    name: candidate.name,
    role: candidate.role,
    title: archetype?.name ?? '',
    description: archetype?.description ?? '',
    spriteId: archetype?.spriteId ?? '',
    skills: getSkillViews(candidate),
    hireCost: candidate.hireCost,
    salaryPerMinute: candidate.salaryPerMinute,
    canHire: blockedReason === null,
    blockedReason,
  }
}

function getStaffView(member: StaffMember, alphaPerMinute: number, book: number): StaffView {
  const archetype = ARCHETYPES_BY_ID.get(member.archetypeId)
  const { record } = member
  const netAlpha = record.grossAlpha - record.tradingCosts
  const burnoutWarning = member.burnedOut || member.burnout >= BURNOUT_WARNING_LEVEL
  let spriteState: SpriteStateKey = isWorking(member) ? 'active' : 'idle'
  if (burnoutWarning) spriteState = 'stressed'
  let status: StaffStatus = member.resting ? 'resting' : 'working'
  if (member.burnedOut) status = 'burnedOut'

  return {
    id: member.id,
    name: member.name,
    role: member.role,
    title: archetype?.name ?? '',
    spriteId: archetype?.spriteId ?? '',
    spriteState,
    status,
    level: member.level,
    xpShare: member.level < MAX_STAFF_LEVEL ? member.xp / getXpToNextLevel(member.level) : null,
    skills: getSkillViews(member),
    morale: member.morale,
    burnout: member.burnout,
    burnoutWarning,
    assignmentKey: getAssignmentKey(member.assignment),
    salaryPerMinute: member.salaryPerMinute,
    book: member.role === 'trader' ? { value: book, limit: getBookLimit(member) } : null,
    alphaPerMinute,
    netAlpha,
    tradingCosts: record.tradingCosts,
    salaryTotal: record.salary,
    contribution: netAlpha - record.salary,
  }
}

function getTeamBonuses(mods: GameModifiers): TeamBonus[] {
  const mult = (label: string, value: number, dormant = false): TeamBonus => ({
    label,
    change: value - 1,
    seconds: null,
    dormant,
  })
  return [
    mult('Slippage', mods.slippageMult),
    mult('Fees', mods.feeMult),
    mult('Trader XP', mods.traderXpMult),
    mult('Analyst XP', mods.analystXpMult),
    mult('Burnout speed', mods.burnoutRateMult),
    mult('Automation speed', mods.automationTickSpeedMult, true),
    {
      label: 'Macro warning',
      change: null,
      seconds: mods.macroLeadTimeTicks / TICKS_PER_SECOND,
      dormant: true,
    },
  ]
}
