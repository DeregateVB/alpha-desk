import type { LeaningId } from '../engine/decision'
import type { AccountId } from './account'
import type { GoodId } from './company'
import type { LifeGoalId } from './lifeGoals'
import type { AssetId } from './market'
import type { OptionKind } from './options'

/** The trading desk: positions, trades, what somebody thought, and who helped. */

/** An asset that a risk officer closed. Traders of the account may not buy it for a while. */
export interface TradeStop {
  accountId: AccountId
  assetId: AssetId
  officerId: string
  /** When it was closed, to see later whether that was right. */
  price: number
  endsTick: number
}

export interface RiskState {
  stops: TradeStop[]
  /** How many orders each officer has refused, by their id. */
  refused: Record<string, number>
}

/**
 * Shares that a trader bought. They lie in the account like all others, and this
 * only says who may sell them. Without it they are simply the player's.
 */
export interface DeskPosition {
  traderId: string
  accountId: AccountId
  assetId: AssetId
  shares: number
  /** Cash paid, costs included. */
  costBasis: number
  /** Fee and slippage of the purchase. */
  costs: number
  openedTick: number
  /** Whose research helped to pick it, and their share of the result. */
  research: { analystId: string; share: number; effect?: HelpEffect } | null
  /** What they settled for if they bought it after a long time without a trade. Missing for all others. */
  bar?: number
  /** Bought outside their own field, because it had nothing for them. */
  isAway?: boolean
  /** Dividends that it has brought so far. */
  income?: number
  /** The charter of the desk when it was bought. */
  mandate?: string
  /** Why it was bought. Missing for trades from before this was noted. */
  thought?: TradeThought
}

/**
 * What a person had in mind when they decided on an order, and what was true at that moment.
 * All moves are over the time a trade usually takes, 0.05 = a rise of 5%.
 */
/** Goods that follow from each other, the first cause first, such as oil and then transport. */
export interface ThoughtChain {
  links: { goodId: GoodId; isDearer: boolean }[]
  /** Whether the company sells the last one. Otherwise it is in its costs. */
  isSold: boolean
}

export interface TradeThought {
  price: number
  /** What there was to see, by the id of a signal. */
  signals: Readonly<Record<string, number>>
  /** All signals together: what a perfect trader would have expected. */
  expected: number
  /** What they expected themselves. */
  believed: number
  /** The part of that which a trap made them believe, and which one. 0 without. */
  tempted: number
  trap: string | null
  /** What they took each signal for. One that never came to their mind is missing. */
  read?: Readonly<Record<string, number>>
  /** From 0 to 1: how much of it they really understood, and how much they thought they did. */
  knows?: number
  sure?: number
  /** What decided it if it was their nature and not what they expected. */
  nature?: LeaningId
  /** The goal in life that drew them there, if it was not their nature. */
  goalId?: LifeGoalId
  /** From -1 to 1: how it looked next to its rivals. Missing: about the same. */
  peers?: number
  /** Part of the tradable shares that trading firms held then. Missing: too little to matter. */
  crowd?: number
  /** What it reminded them of, if anything. */
  memory?: TradeMemory
  /** What they followed, if they thought of `chains`. */
  chain?: ThoughtChain
}

/**
 * What help did to a choice, with the same luck: they would not have noticed it alone, they
 * would have chosen something else, or they would have done the same.
 */
export type HelpEffect = 'found' | 'convinced' | 'agreed'

/** A way to have a part in what somebody else does. */
export type ContributionKind = 'pick' | 'timing' | 'extraShift'

/** The part of one person in something that somebody else did. */
export interface Contribution {
  kind: ContributionKind
  personId: string
  /** Their name at that time, because people leave. */
  personName: string
  /** Null if it was not written down. */
  effect: HelpEffect | null
  /** Their part in the result. Null while there is no result, or for help that is not paid for. */
  money: number | null
}

/** All that one person has done for another in one way. */
export interface InfluenceLink {
  kind: ContributionKind
  fromId: string
  toId: string
  times: number
  /** How often it would have gone another way without them. */
  decisive: number
  /** Their part in the results so far. */
  money: number
}

/** One order placed by a trader. Stays readable after they have left. */
export interface DeskTrade {
  tick: number
  traderId: string
  traderName: string
  assetId: AssetId
  actionType: 'buy' | 'sell'
  /** Set for calls and puts. `shares` are then the shares that it is about. */
  option?: OptionKind
  shares: number
  /** Cash paid or received, costs included. */
  total: number
  /** What spoke for it: a signal id, or one of the reasons in `desk.ts`. */
  reason: string
  /** Result after costs. Null for a purchase. */
  profit: number | null
  /** For a sale: dividends that came in meanwhile. Not part of the profit. */
  income?: number
  /** What a critical trade brought on top. Part of the profit. */
  critical?: number
  /** What a contact in the industry took off the price. Only for a purchase. */
  contact?: number
  /** Who helped, and what it did. */
  parts?: Contribution[]
  /** Missing if there was nothing to decide, such as a rule of the house, or if it was never noted. */
  thought?: TradeThought
  /** For a sale: why it was bought, and when. */
  opened?: TradeThought & { tick: number }
  /** For a sale: fees and slippage of the whole trade. */
  costs?: number
  /** For a sale of a put: what the borrowed shares cost, part of `costs`. */
  borrowCost?: number
  /** For a sale: what helped or hurt most lately without anyone planning for it. */
  cause?: string
  /** For a sale: what they got wrong when they bought it, if it was no good idea. */
  mistake?: Mistake
}

export interface Mistake {
  /** A signal or a trap, see `MISTAKES`. */
  matter: string
  /** Whether they saw it themselves. */
  isLearned: boolean
}

/** What a trader thinks about before the next order. */
export interface DeskLook {
  /** Null when nothing looks good. */
  subject: { assetId: AssetId; action: 'buy' | 'sell'; option?: OptionKind } | null
  /** They decide then. */
  untilTick: number
}

/** How the last trades of a trader went. */
export interface TradeRun {
  /** When they last bought or sold. */
  tick: number
  /** Days between that trade and the one before. */
  waited: number
  /** Good trades in a row, or bad ones below 0. */
  streak: number
}

/** When somebody made up their mind about something, and at which price. */
export interface LastWord {
  tick: number
  price: number
}

export interface DeskState {
  /** By trader. Whoever has none starts one on the next day. */
  looks: Readonly<Record<string, DeskLook>>
  /** What traders study beside that. See `desk/sideLooks.ts`. */
  sideLooks?: Readonly<Record<string, readonly DeskLook[]>>
  /** By trader. */
  runs: Readonly<Record<string, TradeRun>>
  positions: DeskPosition[]
  /** What each trader sold lately, by trader and asset. See `secondThoughts.ts`. */
  sold: Readonly<Record<string, Readonly<Record<AssetId, LastWord>>>>
  /** What each trader studied and left lately, by trader and asset, and since when they find no trade. See `secondThoughts.ts`. */
  turnedDown: Readonly<Record<string, Readonly<Record<AssetId, LastWord>>>>
  quiet: Readonly<Record<string, number>>
  /** Newest first, up to `DESK_LOG_LENGTH`. */
  trades: DeskTrade[]
  /** By charter, for trades of the firm's own money that were bought under one. */
  charterResults?: Readonly<Record<string, CharterResult>>
}

export interface CharterResult {
  trades: number
  net: number
}

/** Something that went another way because of a perk. The words are in `src/data/proof.ts`. */
export type ProofId =
  | 'hypeAvoided' | 'panicAvoided' | 'rumourAvoided' | 'saleAvoided'
  | 'hypeFollowed' | 'panicked' | 'rumourBelieved' | 'soldEarly' | 'tasteFollowed'

export interface ProofCount {
  times: number
  /** The tick of the last time, by asset. Only the latest ones. */
  recent: Record<string, number>
}

/** By person id and perk id. */
export type ProofState = Record<string, Record<string, Partial<Record<ProofId, ProofCount>>>>

/** One thing that somebody did, once its result is known. */
export interface WorkCall {
  assetId: AssetId
  /** Dollars that it brought or cost, or that it saved. */
  money: number
  tick: number
}

/** A trade that somebody kept the firm out of, until it shows whether they were right. */
export interface WaitingCall {
  personId: string
  accountId: AccountId
  assetId: AssetId
  /** -1 for a purchase that did not happen or a trade they closed, 1 for a sale that did not happen. */
  side: 1 | -1
  price: number
  amount: number
  /** What it saved on top, whatever the price does. */
  costs: number
  endsTick: number
}

/** What is counted about the work of one person of the firm. */
export interface WorkReport {
  /** Dollars that trades would have lost without them. Below 0 if they were wrong more often. */
  saved: number
  right: number
  wrong: number
  best: WorkCall | null
  worst: WorkCall | null
  /** Hidden sides of people that they found out about. */
  found: number
  /** Dollars of the last while. Older days count less and less. `dividends` are a part of `brought`. */
  recent: { brought: number; dividends: number; paid: number; days: number }
  /** Totals at the last look, to see what is new. */
  seen: { accountId: AccountId; brought: number; dividends: number; paid: number }
}

export interface StaffReportsState {
  waiting: WaitingCall[]
  /** By person. */
  people: Record<string, WorkReport>
  /** Who invited a recruit, by the id of the recruit. */
  invited: Record<string, string>
}

/** How often someone learned from each kind of mistake. By person id and `MISTAKES` id. */
export type MistakesState = Record<string, Record<string, number>>

/** A trade with a stock that somebody cannot forget. See `memories.ts`. */
export interface StockMemory {
  assetId: AssetId
  /** 0.2 = made 20% with it. */
  gain: number
  /** From 0 to 1, on the day it happened. */
  strength: number
  tick: number
}

/** What a stock reminded somebody of when they traded it. */
export interface TradeMemory {
  gain: number
  /** Another company of the industry. Missing if it was the stock itself. */
  name?: string
}

/** By person id, the strongest first. */
export type MemoriesState = Record<string, readonly StockMemory[]>

/** The attention that somebody gets from a helper, such as a desk leader or an analyst. */
export interface Backing {
  /** Parts of the helper's attention. */
  units: number
  sinceTick: number
  /** Why they got the last part. See `BACKING_REASONS` and `ADVICE_REASONS`. */
  reason: string
}

/** What one analyst does with their time. */
export interface AttentionPlan {
  /** When they think about it again. */
  nextTick: number
  /** By trader, and `DIGGING` for work of their own. */
  parts: Record<string, Backing>
  /** Days of full attention that each trader has had from them so far. */
  together: Record<string, number>
}

/** Belongs to `advice.ts`. */
export interface AttentionState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
  /** By analyst. */
  people: Record<string, AttentionPlan>
}

/** Belongs to `backing.ts`. */
export interface BackingState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
  /** By account, because every desk has its own leader. */
  desks: Record<AccountId, { nextTick: number; traders: Record<string, Backing> }>
}
