import type { AccountId } from './account'
import type { VisitTaskId } from './factory'
import type { AssetId } from './market'
import type { FeatId, Perk, SituationId, SkillPlan } from './perks'
import type { RoomEffect } from './rooms'

/** The people in the office, and what is known about them. */

export type StaffRole = 'trader' | 'analyst' | 'riskOfficer' | 'officeManager' | 'hrManager' | 'deskLeader' | 'clientManager' | 'dealmaker' | 'systemsEngineer'

export type StaffSkill =
  | 'execution'
  | 'macroSense'
  | 'riskControl'
  | 'quant'
  | 'research'
  | 'macroModeling'
  | 'valuation'
  | 'quantResearch'
  | 'riskAnalysis'
  | 'composure'
  | 'organization'
  | 'empathy'
  | 'judgment'
  | 'leadership'
  | 'charm'
  | 'negotiation'
  | 'systems'

/** Exactly the skills that the role lists, from `MIN_SKILL` to `MAX_SKILL`. */
export type StaffSkills = Partial<Record<StaffSkill, number>>

/** Static registry entry: a kind of job. */
export interface RoleDefinition {
  id: StaffRole
  /** Heading of the group on the staff tab. */
  plural: string
  skills: readonly StaffSkill[]
  /** Which skills decide the result on each scope. Weights sum to 1. */
  scopeWeights: Readonly<Record<AssignmentScope, StaffSkills>>
  /** The global bonus that speeds up this role's XP. Null if none does. */
  xpModifier: 'traderXpMult' | 'analystXpMult' | null
  /** Works on everything at once: has no assignment, and a second one adds next to nothing. */
  isPost?: boolean
  /** Nobody of this job applies before the firm has so many people, because there is nothing to do yet. */
  fromTeam?: number
}

/** What a person covers. `macro` is the whole portfolio. */
export type StaffAssignment =
  | { scope: 'macro' }
  | { scope: 'sector'; sector: string }
  | { scope: 'ticker'; assetId: AssetId }

export type AssignmentScope = StaffAssignment['scope']

/** Static registry entry: a type of person within a role. */
export interface StaffArchetype {
  id: string
  role: StaffRole
  name: string
  description: string
  spriteId: string
  /** Grows fastest on a level up. */
  primarySkill: StaffSkill
  /** Only for people in the registry. Recruits have worked somewhere before. */
  firstJob?: {
    /** What the choice of the first person says about this type: how they play, for somebody who knows nothing yet. */
    heading: string
    text: string
  }
  /** Traders only: money that a good one handles well at level 1. Skill and level count on top. */
  bookLimit?: number
  /** What makes this type work in another way than the others. It counts like a perk that nobody can lose. */
  nature?: Pick<Perk, 'modifiers' | 'leanings' | 'sees' | 'parts' | 'ability'>
}

export interface StaffCandidate {
  /** Also the id of the person once hired. */
  id: string
  role: StaffRole
  archetypeId: string
  name: string
  skills: StaffSkills
  hireCost: number
  salaryPerMinute: number
  /** Leave it out for someone without a limit of their own. */
  potential?: StaffPotential | null
  /** Ids of what they were born with. */
  traits?: readonly string[]
}

/** Fixed when a person is created. Hidden: read it through `potential.ts`. */
export interface StaffPotential {
  /** No skill grows past this. */
  limit: number
  /** Where in the range that others guess the limit lies, 0 = low end, 1 = high end. */
  guessAt: number
}

/** Someone who looks for a job for a while. */
export interface Recruit {
  person: StaffCandidate
  leavesTick: number
  /** The HR manager asked them to wait. Nobody lets themselves be asked twice. */
  isHeld?: true
  /** The player wants to keep them on the list when an ad brings new people. They still leave on time. */
  isPinned?: true
}

export interface RecruitsState {
  /** Their own random numbers, apart from those of the market. */
  rngState: number
  /** Makes ids that are never used twice. */
  nextNumber: number
  nextArrivalTick: number
  pool: Recruit[]
  /** The next ad can run from then on. */
  nextRefreshTick?: number
  /** The job that the HR manager looks for first. */
  scoutFor?: StaffRole
}

/** Somebody who works here for a while before the player decides. */
export interface Trial {
  /** As they were when they came. They are in `state.staff` as well. */
  person: StaffCandidate
  /** When they would have taken another job. Null for people who wait forever. */
  leavesTick: number | null
  startTick: number
  endsTick: number
  /** What the player has paid already. */
  paid: number
}

export interface TrialsState {
  /** Their own random numbers, apart from those of the market. */
  rngState: number
  current: Trial | null
  /** Whoever had their trial already. Nobody gets a second one. */
  triedIds: string[]
  /** Whom the firm invites by itself. Null: nobody. */
  invites: StaffRole | 'anyone' | null
}

/** `src/data/abilities.ts` says what each one is. */
/** Work that belongs to a type of employee. See `src/data/staffTypes.ts`. */
export type StaffTaskId =
  | 'trade'
  | 'advise'
  | 'earlyNews'
  | 'scout'
  | 'inquire'
  | 'limitRisk'
  | 'stopTrades'
  | 'checkOrders'
  | 'runOffice'
  | 'seatPeople'
  | 'meetPeople'
  | 'inviteRecruits'
  | 'backTraders'
  | 'coachTraders'
  | 'leadTeam'
  | 'findClients'
  | 'sendTraders'
  | 'makeDeals'
  | 'openDoors'
  | 'runMachines'
  | 'tuneRules'
  | 'writePrograms'
  | 'meetWorkers'
  | 'bookTrucks'
  | 'nextLevel'
  | 'bigOrder'
  | 'extraShift'
  | 'findTalent'
  | 'fillJobs'
  | 'orderLines'
  | 'growHome'
  | VisitTaskId
  | 'pickTeam'
  | 'spendExtra'

/** Static registry entry: something that a type of employee does. */
export interface StaffTask {
  name: string
  description: string
  /** What it has an effect on, so that every type is tied into the rest of the game. */
  feeds: string
  /** Nobody else can do it. Otherwise it is everyday work, which others may share or cover. */
  isSpecial?: boolean
  /** Whoever covers the empty job still does this too. To make it special for real, end that. */
  isCovered?: boolean
}

/** What the player lets a person do. A future limit, such as on risk, goes here. */
export interface StaffMandate {
  /** Traders only: share of the cash outside the reserve, plus their own trades, that they may invest. 0 to 1. */
  budgetShare: number
  /** Traders only: also invests more than they handle well, and gets worse at it. */
  stretch?: boolean
  /** Burnout at which they take a break by themselves. 0 to 1, and 1 means never. Missing: like everyone. */
  breakAt?: number
  /** Between the two ends of the setting of their job, -1 to 1. Missing: in the middle. See `jobSettings.ts`. */
  setting?: number
  /** Traders only: the client manager may send them to clients. */
  serves?: boolean
  /** Dealmakers only: share of the firm's money that they may have in deals. 0 to 1. */
  dealShare?: number
}

/** A course that somebody takes. */
export interface StudyState {
  courseId: string
  /** What they want to get better at. */
  skill: StaffSkill
  endsTick: number
}

/** Lifetime totals of one person. */
export interface StaffRecord {
  /** Result of closed trades before costs. For an analyst, their part of it. */
  grossAlpha: number
  /** Trading fees and slippage. Always 0 for analysts. */
  tradingCosts: number
  /**
   * For a trader, closed trades and how many of them made money. For a risk officer,
   * trades they stopped, and after how many of them the price was lower.
   */
  closedTrades: number
  goodTrades: number
  salary: number
  /** For a trader, dividends of the shares that they looked after. Missing before the first. */
  dividends?: number
}

/** Both are 1 for somebody without support. */
export interface StaffSupport {
  /** What their output is multiplied by. */
  output: number
  /** What the speed is multiplied by at which they tire. */
  tiring: number
}

/** All that belongs to a job and not to the person. */
export type JobRecord = Pick<StaffMember, 'role' | 'archetypeId' | 'skills' | 'potential' | 'perks' | 'items' | 'skillPlan' | 'line' | 'level' | 'xp' | 'giftedPoints'>

/** A hired person. */
export interface StaffMember {
  id: string
  role: StaffRole
  /** Who employs them: pays the salary and gets what they earn. */
  accountId: AccountId
  archetypeId: string
  name: string
  skills: StaffSkills
  /** Null for people without a limit of their own, such as those from old saves. */
  potential: StaffPotential | null
  /** Ids of what they were born with. Never changes. */
  traits: readonly string[]
  /** Ids of the perks they got since then. */
  perks: string[]
  /** Ids of all personal items they have earned. Those in use are also in `perks`. */
  items: string[]
  /** How often each feat happened. */
  feats: Partial<Record<FeatId, number>>
  /** How they spend skill points on their own. */
  skillPlan: SkillPlan
  /** Id of the skill line they have found in themselves. Null until then. */
  line: string | null
  level: number
  xp: number
  /** See `Learner`. */
  giftedPoints?: number
  /** The course they take now. */
  study?: StudyState
  /** Ids of the courses they are done with. */
  courses?: string[]
  /** The colleague they teach. */
  studentId: string | null
  /** Before their personal bonuses. `getSalary` has the wage they are paid. */
  salaryPerMinute: number
  /** 0 = miserable, 1 = delighted. */
  morale: number
  /** 0 = fresh, 1 = burned out. */
  burnout: number
  /** Sent to rest by the player, until the player calls them back. */
  resting: boolean
  /** Forced rest. Ends without the player once they have recovered. */
  burnedOut: boolean
  /** A break of their own. Ends by itself, much sooner than a burnout would. */
  onBreak?: boolean
  /** What the office manager does for them now. */
  support?: StaffSupport
  /** Moments that are there now and that their perks ask for. Missing: none. */
  now?: readonly SituationId[]
  /** What the room does in which they sit. Only in a building with rooms. */
  room?: RoomEffect
  assignment: StaffAssignment
  mandate: StaffMandate
  record: StaffRecord
  /** The job they had before they led a team, or the other way round. They can go back to it. */
  otherJob?: JobRecord
}

/** What one person has decided to work on. The assignment itself is on the person. */
export interface FocusPlan {
  /** What the player would like them to work on. Null: no wish. */
  wish: StaffAssignment | null
  sinceTick: number
  /** When they think about it again. */
  nextTick: number
  /** Id of the reason. Null if they never picked anything themselves. */
  reason: string | null
}

/** Days that each person has worked in an industry, by person id and industry. */
export type KnowledgeState = Record<string, Record<string, number>>

export interface FocusState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
  /** By person id. */
  plans: Record<string, FocusPlan>
}

/** Belongs to `insight.ts`. */
export interface InsightState {
  /** Days that the player knows each person for, by their id. */
  days: Readonly<Record<string, number>>
  /** The same for how far they can grow, which takes much longer. */
  watched: Readonly<Record<string, number>>
  /** What somebody last thought of what a person does not say, and of how far they can grow. */
  opinions: Readonly<Record<string, { by: string; worth: number; limit?: number }>>
  /** Own random numbers, so that talks never change the market. */
  rngState: number
}
