import { getSkillCeiling, overflowStatCurve } from '../mastery'
import { ADVICE_LIMIT, SMALL_ORDER, DESK_HYPE_SCALE, MAX_SKILL, MIN_SKILL, RESEARCH_MAX_BOOST, SPEED_GAIN } from '../../data/config'
import { AWAY_SKILL, ORDER_SLIP, POSITION_SHARE } from '../../data/skillCurves'
import type { TraderStyle } from '../../data/traderStyles'
import { TRADER_STYLES } from '../../data/traderStyles'
import type {
  AccountId,
  AccountState,
  AssetDefinition,
  DeskPosition,
  GameModifiers,
  GameState,
  OptionContract,
  OptionKind,
  StaffMember,
} from '../../types/game'
import { hasAbility } from '../abilities'
import { getAccount } from '../accounts'
import { getAdviceFactor, getAdvisers } from '../advice'
import { getBackingEffects, weigh } from '../backing'
import { readCurve } from '../curve'
import type { Option } from '../decision'
import { getExpertBook } from '../experts'
import { getOwed } from '../fund'
import { getHandledMoney, getMostMoney } from '../handledMoney'
import { getFieldBonus } from '../knowledge'
import { getMainClue, getOpinion, getSize } from '../opinions'
import { getOptionsWorthOf } from '../options'
import { getModifiers } from '../modifiers'
import { getPersonModifiers } from '../person'
import { getPositions } from '../positions'
import { getProgramEffects, getStudyTime } from '../programs'
import { rememberEach } from '../remember'
import { getInvestable } from '../reserve'
import { getRoomTips } from '../rooms'
import { getSeatResearch } from '../seating'
import type { Outlook } from '../signals'
import { getHype, getRumour } from '../signals'
import { capChance } from '../stacking'
import { covers, getEffectiveness, getOutput } from '../staffMember'
import { canDo } from '../staffTasks'
import type { Opinion, Trap } from '../thinking'
import type { SkipNote } from './passes'

/** What one trader has and knows when they decide: money, colleagues, traps, and what they think of an asset. */

export type Order =
  | { kind: 'buy'; def: AssetDefinition; shares: number; research: DeskPosition['research']; bar?: number; isAway?: boolean }
  | { kind: 'sell'; position: DeskPosition; research?: DeskPosition['research'] }
  | { kind: 'open'; def: AssetDefinition; option: OptionKind; strike: number; units: number; premium: number; swing: number; growth: number; research: DeskPosition['research'] }
  | { kind: 'close'; contract: OptionContract; research?: DeskPosition['research'] }

export interface OrderPlan {
  order: Order
  reason: string
}

/** Everything a trader knows when they look for something to do. */
export interface TraderView {
  trader: StaffMember
  account: AccountState
  state: GameState
  mods: GameModifiers
  positions: readonly DeskPosition[]
  budget: TraderBudget
  getOutlook: (def: AssetDefinition) => Outlook
  /** What looks like a chance or a danger on an asset, but is not. */
  getTraps: (def: AssetDefinition) => Trap[]
  /** Their skill on one asset, with the help of the best analyst who covers it. */
  getInsight: (def: AssetDefinition) => Insight
  /** They have taken their time for it, and do not only look around. */
  isStudied: boolean
  /** The only orders that matter now. Without it, all do. Thinking costs the most time in the game, so sources skip the rest first. */
  isAsked?: (def: AssetDefinition, action: 'buy' | 'sell', option?: OptionKind) => boolean
  /** For tools that want to know why something was left out. It never changes a choice. */
  note?: ((skip: SkipNote) => void) | undefined
}

interface Insight {
  skill: number
  /** Without the analyst. */
  alone: number
  research: DeskPosition['research']
}

/** What a trader could do now, with the real worth of each. Doing nothing is worth 0. */
export type OrderSource = (view: TraderView) => Option<OrderPlan>[]

/** Reasons that are not a signal. */
export const HUNCH = 'hunch'

export const HYPE = 'hype'

export const RUMOUR = 'rumour'

export const SPENT = 'spent'

export const REASSIGNED = 'reassigned'

export const DELISTED = 'delisted'

export const PAYOUT = 'payout'

export const STOPPED = 'stopped'

export const LEFTOVER = 'leftover'

export const RULE = 'rule'

export const SWAPPED = 'swapped'

/** Sold although they still like it, and nothing looks better. */
export const LET_GO = 'letGo'

export const DEAL = 'deal'

export const DEAL_OVER = 'dealOver'

export const ESCAPED = 'escaped'

/** A call or put whose time was up. */
export const EXPIRED = 'expired'

/** A put given back because the stock is crowded and rising. */
export const SQUEEZED = 'squeezed'

type FormedOpinion = ReturnType<typeof thinkAbout>

/** Buying, selling and swapping all ask for the same opinions. A view never changes, so neither do they. */
const formed = new WeakMap<TraderView, Map<AssetDefinition, FormedOpinion>>()

/** What they think of an asset, with help and without. */
export function formOpinion(view: TraderView, def: AssetDefinition): FormedOpinion {
  let known = formed.get(view)
  if (!known) formed.set(view, (known = new Map()))
  let opinion = known.get(def)
  if (!opinion) known.set(def, (opinion = thinkAbout(view, def)))
  return opinion
}

function thinkAbout(view: TraderView, def: AssetDefinition) {
  const { state, trader, isStudied } = view
  const insight = view.getInsight(def)
  const traps = view.getTraps(def)
  const outlook = view.getOutlook(def)
  const thinkWith = (skill: number) => getOpinion(state, trader, def, outlook, traps, skill, isStudied)
  const opinion = thinkWith(insight.skill)
  return { insight, outlook, opinion, alone: insight.skill > insight.alone ? thinkWith(insight.alone) : opinion }
}

/** What spoke most for an order in their eyes. */
export function getOwnReason(view: TraderView, def: AssetDefinition, opinion: Opinion, sign: number, otherwise: string): string {
  const clue = getMainClue(opinion, sign)
  const isFooled = opinion.tempted * sign > Math.max(0, (clue ? (opinion.read[clue] ?? 0) : 0) * sign)
  return isFooled ? getTrapReason(view.getTraps(def)) : (clue ?? otherwise)
}

export const priceOf = (state: GameState, assetId: string): number => state.assets[assetId]?.price ?? 0

export interface TraderBudget {
  /** Value of their open positions. */
  invested: number
  /** Most they may have invested now. */
  limit: number
  /** Most that they handle well, however large the account is. */
  handles: number
  /** What the player lets them invest. They stop at `handles`, unless they may stretch. */
  allowed: number
  /** How much of their skill is left if they invest all that is allowed. Below 1 if it is too much. */
  focus: number
}

export function getTraderBudget(state: GameState, trader: StaffMember): TraderBudget {
  const { weight, book } = getBackingEffects(state, trader)
  const handles = getHandledMoney(trader) * book * getProgramEffects(state, trader).book * getExpertBook(state, trader) * getModifiers(state).bookLimitMult
  const invested = getPositions(state, trader).reduce(
    (sum, { assetId, shares }) => sum + shares * priceOf(state, assetId),
    getOptionsWorthOf(state, trader),
  )
  // Of free cash and their own positions, so that several traders share what is there
  // and none of them can use up the last dollar.
  const account = getAccount(state, trader.accountId)
  const cash = account ? getInvestable(state, account).cash : 0
  const share = weigh(trader.mandate.budgetShare, weight) * (cash + invested)
  // Whoever may stretch does so within limits, or one trader could buy a whole company for a very rich firm.
  const allowed = trader.mandate.stretch ? Math.min(share, getMostMoney(trader, handles)) : share
  return {
    invested,
    limit: Math.min(allowed, getMostMoney(trader, handles)),
    handles,
    allowed,
    focus: allowed > handles ? handles / allowed : 1,
  }
}

/** The part of a trader's result that comes from their program: money they could not handle without it, and time. */
export function getProgramShare(state: GameState, trader: StaffMember): number {
  const effects = getProgramEffects(state, trader)
  const { book } = effects
  const budget = getTraderBudget(state, trader)
  const { limit, handles, allowed } = budget
  const alone = limit > 0 && !trader.mandate.stretch ? Math.min(1, Math.min(handles / book, allowed) / limit) : 1
  return 1 - alone / (1 + SPEED_GAIN * (1 - getStudyTime(effects, budget)))
}

/** Someone with more money than they handle well does everything worse, buying and selling. */
export function strain(trader: StaffMember, { focus }: TraderBudget): StaffMember {
  if (!trader.mandate.stretch || focus >= 1) return trader
  const skills = Object.entries(trader.skills).map(([id, skill]) => [id, Math.max(MIN_SKILL, skill * focus)])
  return { ...trader, skills: Object.fromEntries(skills) }
}

/** How much money of an account its traders can handle well. */
export const getDeskCapacity = (state: GameState, accountId: AccountId): number =>
  getModifiers(state).bookLimitMult *
  state.staff
    .filter((member) => canDo(member, 'trade') && member.accountId === accountId)
    .reduce((sum, trader) => sum + getHandledMoney(trader) * getBackingEffects(state, trader).book * getProgramEffects(state, trader).book * getExpertBook(state, trader), 0)

/** The largest part of the budget that goes into one of so many assets. */
export function getPositionShare(trader: StaffMember, assetCount: number): number {
  const skill = trader.skills.riskControl ?? MIN_SKILL
  // Past 99 only a master's own skill counts, as in `getWorkSkill`.
  const riskControl = Math.min(overflowStatCurve(Math.max(MAX_SKILL, skill)), overflowStatCurve(skill) * getOutput(trader))
  const share = readCurve(POSITION_SHARE, riskControl) * getPersonModifiers(trader).positionShareMult
  // Someone who covers a single asset can put everything into it.
  return Math.min(1, Math.max(share, 1 / assetCount))
}

/** How much of their budget they would put into something, if all of it was free. */
export const getWantedMoney = ({ budget }: TraderView, opinion: Opinion, positionShare: number): number =>
  budget.limit * Math.min(1, positionShare * getSize(opinion))

/** The account owes more than its cash, so something has to go. The trader picks what. */
export const mustRaiseCash = (state: GameState, account: AccountState): boolean =>
  getOwed(state, account.id) > account.cash

export const getResearchStrength = (
  state: GameState,
  analyst: StaffMember,
  field: string,
  ahead = 0,
): number =>
  capChance(
    (getEffectiveness(analyst) + getFieldBonus(state, analyst, field, ahead).skill) *
      getPersonModifiers(analyst).researchMult,
  )

/** An analyst closes part of the gap between the trader and top skill. */
export function getInsightReader(state: GameState, trader: StaffMember): TraderView['getInsight'] {
  const usual = getEffectiveness(trader)
  const abroad = readCurve(AWAY_SKILL, usual * MAX_SKILL)
  const ceiling = getSkillCeiling(trader)
  const toSkill = (value: number) => Math.min(ceiling, Math.max(MIN_SKILL, value * MAX_SKILL))
  const analysts = getAdvisers(state, trader)
  return rememberEach((def) => {
    // Outside their own field they know less.
    const own = usual * (covers(trader.assignment, def) ? 1 : abroad) + getFieldBonus(state, trader, def.sector).skill
    const [best] = analysts
      .filter(({ assignment }) => covers(assignment, def))
      .map((member) => ({
        member,
        // After the limit, or a great analyst would be no better beside someone.
        strength:
          getResearchStrength(state, member, def.sector) *
          getSeatResearch(state, member.id, trader.id) *
          getRoomTips(state, member.id, trader.id) *
          getAdviceFactor(state, member, trader.id),
      }))
      .sort((a, b) => b.strength - a.strength)
    const help = best ? Math.max(0, 1 - own) * Math.min(ADVICE_LIMIT, RESEARCH_MAX_BOOST * best.strength) : 0
    const total = own + help
    return {
      skill: toSkill(total),
      alone: toSkill(own),
      research: best && help > 0 ? { analystId: best.member.id, share: help / total } : null,
    }
  })
}

/** Whatever wrongly seems to move a price. Another trap is one more entry here. */
function getTrapReader(state: GameState, accountId: AccountId): TraderView['getTraps'] {
  const readRumour = getRumour(state, accountId)
  return rememberEach((def) => [
    { id: HYPE, value: DESK_HYPE_SCALE * getHype(state, def) },
    { id: RUMOUR, value: readRumour(def) },
  ])
}

/** The largest one gives the reason. */
export const getTrapReason = (traps: readonly Trap[]): string =>
  traps.reduce((most, trap) => (Math.abs(trap.value) > Math.abs(most.value) ? trap : most)).id

export interface OrderSubject {
  assetId: string
  action: 'buy' | 'sell'
  /** Set for a call or a put. */
  option?: OptionKind
}

export function getSubject({ order }: OrderPlan): OrderSubject {
  switch (order.kind) {
    case 'buy':
      return { assetId: order.def.id, action: 'buy' }
    case 'sell':
      return { assetId: order.position.assetId, action: 'sell' }
    case 'open':
      return { assetId: order.def.id, action: 'buy', option: order.option }
    case 'close':
      return { assetId: order.contract.assetId, action: 'sell', option: order.contract.kind }
  }
}

/** Whether an order is a bet that the price rises, or that it falls. Buying a put is the second. */
export const getDirection = (action: 'buy' | 'sell', option?: OptionKind): 'buy' | 'sell' =>
  option === 'put' ? (action === 'buy' ? 'sell' : 'buy') : action

export function createView(
  state: GameState,
  member: StaffMember,
  account: AccountState,
  mods: GameModifiers,
  getOutlook: TraderView['getOutlook'],
): TraderView {
  const budget = getTraderBudget(state, member)
  const trader = strain(member, budget)
  return {
    trader,
    account,
    state,
    mods,
    positions: getPositions(state, trader),
    budget,
    getOutlook,
    getTraps: getTrapReader(state, trader.accountId),
    getInsight: getInsightReader(state, trader),
    isStudied: false,
  }
}

/** Their skill on the current assignment, without help. */
export const getOwnSkill = (trader: StaffMember): number => getEffectiveness(trader) * MAX_SKILL

export function getTraderStyle(trader: StaffMember): TraderStyle {
  const skill = getOwnSkill(trader)
  return TRADER_STYLES.findLast(({ minSkill }) => skill >= minSkill) ?? TRADER_STYLES[0]
}

/** Whoever is good with small orders loses nothing on them, and as much as others on large ones. */
function getSmallOrderMult(trader: StaffMember, amount: number): number {
  if (!hasAbility(trader, 'smallOrders')) return 1
  const size = amount / getHandledMoney(trader)
  return Math.min(1, Math.max(0, (size - SMALL_ORDER.free) / (SMALL_ORDER.usual - SMALL_ORDER.free)))
}

/** What a clumsy order of this size costs. */
/** Without `mods`, what they would lose alone. */
export const getSlip = (trader: StaffMember, amount: number, mods?: Pick<GameModifiers, 'clumsyMult'>): number =>
  amount *
  (mods?.clumsyMult ?? 1) *
  readCurve(ORDER_SLIP, (trader.skills.execution ?? trader.skills.negotiation ?? MIN_SKILL) * getOutput(trader)) *
  getPersonModifiers(trader).slipMult *
  getSmallOrderMult(trader, amount)
