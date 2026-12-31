import type { WorldId } from '../data/tabs'
import type { GoodId } from './company'
import type { AssetId } from './market'
import type { GameModifiers } from './state'

/** Events, decisions during them, news and the journal. */

/** What an event hits. */
export type EventTarget =
  | { reach: 'market' }
  | { reach: 'sector'; sector: string }
  | { reach: 'company'; assetId: AssetId }

/** Every number is at strength 1. */
export interface EventEffect {
  /** Defaults to what the event itself hits. */
  on?: EventTarget
  /** Total push on the price over the whole event. -0.2 = about 20% down. */
  priceMove?: number
  volatilityMult?: number
  /** Changes the business for good: what it can sell, and what it keeps of that. */
  revenueMult?: number
  marginMult?: number
  /** Part of its own shares that a company buys and retires. The others are worth more then. */
  buyback?: number
  /** Changes how well liked a company is. It comes back over time. */
  brandMult?: number
  /** Pushes prices of goods while the event lasts, whatever it hits. 1.2 = 20% up. */
  goodPrices?: Readonly<Record<GoodId, number>>
  /** Brings buyers of goods with a market of their own, or takes them. Makers follow over time. */
  goodBuyers?: Readonly<Record<GoodId, number>>
}

/** Static registry entry: something that can happen. */
export interface GameEventDefinition {
  id: string
  name: string
  description: string
  /** The sector or company is drawn at random. */
  reach: EventTarget['reach']
  /** Limits the draw to these sectors, or to companies in them. */
  sectors?: readonly string[]
  /** How often it happens on average. 0 = only when something starts it. */
  timesPerYear: number
  durationDays: number
  effects: readonly EventEffect[]
  /**
   * How the story may go on when it ends, on the same target. At most one happens,
   * and nothing if the chances add up to less than 1.
   */
  followUps?: readonly { eventId: string; chance: number }[]
}

export interface ActiveEvent {
  /** Counts up over the whole game. */
  id: number
  eventId: string
  target: EventTarget
  strength: number
  startedTick: number
  endTick: number
}

/** What an event means for the player, whatever it is called. */
export type EventSituation = 'marketUp' | 'marketDown' | 'demandUp' | 'demandDown'

/** What a decision of the player does. Everything is as usual where it says nothing. */
export interface ChoiceEffects {
  // While the event lasts, for the trading firm.
  modifiers?: Partial<GameModifiers>
  // While the event lasts, for the company.
  /** Raises prices, as a share of the profit margin. Below 0 lowers them. */
  priceShare?: number
  // At once.
  /** Costs such a share of all that the firm has. */
  worthShare?: number
  /** Out of so many people without a job, the best one looks for one at the firm. */
  recruitPicks?: number
  /** Costs such a share of a year's profit of the company. */
  profitShare?: number
  brandMult?: number
  demandMult?: number
}

export interface OpenEventChoice {
  eventId: string
  choiceId: string
  /** Null until the player answers. */
  optionId: string | null
  /** What came of it at once, such as who asks for a job. */
  note: string | null
  endTick: number
  /** What the answer has changed in the profit of the company so far. */
  brought: number
}

/** At most one question at a time in each world. */
export interface EventChoicesState {
  open: Partial<Record<WorldId, OpenEventChoice>>
  /** When the next question may come. */
  nextTick: Partial<Record<WorldId, number>>
}

/** An event that will happen. The world knows it, and people may hear of it. */
export interface UpcomingEvent {
  /** Stays the same when the event starts. */
  id: number
  eventId: string
  target: EventTarget
  strength: number
  startTick: number
}

export interface EventsState {
  upcoming: UpcomingEvent[]
  active: ActiveEvent[]
  nextId: number
}

export type JournalKind =
  | 'regimeStarted'
  | 'eventStarted'
  | 'eventEnded'
  | 'hired'
  | 'left'
  | 'trialOver'
  | 'starRecruit'
  | 'talentShown'
  | 'titleEarned'
  | 'bookFound'
  | 'gemShown'
  | 'talentFound'
  | 'flawShown'
  | 'levelUp'
  | 'lineFound'
  | 'courseDone'
  | 'burnedOut'
  | 'officeMoved'
  | 'listed'
  | 'delisted'
  | 'bankrupt'
  | 'mergerRumour'
  | 'mergerPlanned'
  | 'mergerFailed'
  | 'merged'
  | 'spunOff'
  | 'contractLost'
  | 'contractWon'
  | 'founded'
  | 'permitGranted'
  | 'siteBuilt'
  | 'report'
  | 'leaderChanged'
  | 'leaderHired'
  | 'leaderBuilt'
  | 'savedFor'
  | 'breakthrough'
  | 'fundOpened'
  | 'fundClosed'
  | 'gemFound'
  | 'gemBought'
  | 'gemSold'
  | 'gemListed'
  | 'stakeLost'
  | 'takenOver'
  | 'subsidiaryClosed'
  | 'falseRumour'
  | 'afk'
  | 'stageReached'
  | 'milestone'
  | 'clientPaid'
  | 'dealListed'
  | 'machinesDown'
  | 'clientLeft'
  | 'clientThanked'
  | 'clientFriend'
  | 'clientGone'
  | 'startupMoved'
  | 'teamOpened'
  | 'teamStar'
  | 'teamOffer'
  | 'teamChief'
  | 'teamRank'
  | 'rivalOpened'
  | 'rivalClosed'
  | 'rivalHired'
  | 'rivalStar'
  | 'goalSet'
  | 'goalReached'
  | 'goalMissed'

/** What one analyst believes about a story, before or while it happens. */
export interface NewsTip {
  analystId: string
  /** The id of the event. Null for a rumour that is not true, which the player must not see. */
  storyId: number | null
  eventId: string
  target: EventTarget
  /** How strong they think it is. 1 = as strong as usual. */
  strength: number
  heardTick: number
  /** When a rumour falls apart. Only counts without a story. */
  dueTick: number
  /** Everyone knows of it by now. */
  isPublic: boolean
}

/** Special moments of people with enough experience. */
export interface MomentsState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
}

export interface TipsState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
  tips: NewsTip[]
  /** How often what someone heard early turned out true, by person id. */
  records: Record<string, TipRecord>
}

export interface TipRecord {
  right: number
  wrong: number
}

/** One notable moment. News, missions and diaries can all read these. */
export interface JournalEntry {
  tick: number
  kind: JournalKind
  /** Registry or person id of what it is about. */
  subjectId: string
  /** Its name at that time, because people leave. */
  label: string
  /** The sector or asset an event hit. Null for the whole market and the rest. */
  targetId: string | null
}
