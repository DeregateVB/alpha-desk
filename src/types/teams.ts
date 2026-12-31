import type { AccountId } from './account'
import type { Mind } from './factory'

/** Trading teams that a chief runs alone. The player picks the chief, the money and one wish. */

/** Static registry entry: a place where one team can work. */
export interface TeamPlace {
  id: string
  name: string
  description: string
  /** Every place is on one map, so that later ones can be in other buildings and cities. */
  city: string
  building: string
  /** The chief needs one too. */
  seats: number
  cost: number
  rentPerMinute: number
  /** Id of the smallest office that the firm needs for it. */
  fromOffice: string
}

/** What happened in a team. The words are in `src/data/teams.ts`. */
export type TeamEventKind = 'opened' | 'chief' | 'joined' | 'replaced' | 'course' | 'offer' | 'stayed' | 'left' | 'star' | 'toMain' | 'awayToLead' | 'steppedBack' | 'fromMain' | 'hired' | 'chiefGone'

export interface TeamEvent {
  tick: number
  kind: TeamEventKind
  /** Names at that time, because people leave. */
  name: string
  /** Whoever had the seat before, or the name of a course. */
  other?: string
  /** What the chief says about it. */
  reason?: string
}

/** Somebody of a team thinks about a job elsewhere. */
export interface TeamOffer {
  staffId: string
  untilTick: number
  /** How good it is. 0.5 is usual. */
  pull: number
}

/** What the player lets the chief do about people. What is missing follows the usual rules. */
export interface TeamHiring {
  /** Only the player fills and changes seats. The chief still leads and teaches. */
  isByPlayer?: true
  /** The most that one person may cost, as a share of the money of the team. */
  spendShare?: number
  /** People in the team, the chief included. Never more than there are seats. */
  mostPeople?: number
}

export interface Team {
  id: number
  /** The money of the team. Everybody in the team works for this account, the chief included. */
  accountId: AccountId
  placeId: string
  openedTick: number
  chiefId: string | null
  /** What the player asks the chief for, and how much the chief trusts the player. */
  mind: Mind
  /** Part of all the money of the firm that the team may have. 0 to 1. */
  share: number
  /** Missing: the chief decides alone. */
  hiring?: TeamHiring
  /** What the firm gave, less what came back. */
  given: number
  /** The most it ever earned. The chief gets a part of what is above it. */
  bestProfit: number
  paidToChief: number
  /** When the chief looks at the team again. */
  nextTick: number
  offers: TeamOffer[]
  /** People who are known as a star already. */
  starIds: string[]
  /** Newest first. */
  log: TeamEvent[]
}

/** How one team did in one round of the ranking. */
export interface TeamRound {
  /** What its shares brought, sold or not. */
  earned: number
  /** How many traders and analysts it had on average. */
  people: number
  /** Who brought the most. Null if nobody brought anything. */
  best: string | null
}

export interface TeamScore {
  /** What its shares had earned when the round began. */
  startGain: number
  /** Its traders and analysts added up over the days of the round, to get the average. */
  peopleDays: number
  days: number
  /** What each person had brought when the round began. */
  brought: Record<string, number>
  /** The finished rounds that still count. Newest first. */
  rounds: TeamRound[]
  /** How many rounds it ended on the first place. */
  wins: number
}

/** Which team does best, the main one included. Nobody in the game decides anything by it. */
export interface RankingState {
  /** When the round is over. 0 while there is only one team. */
  endsTick: number
  /** Accounts of the teams, the best first, after the last round and the one before it. */
  order: AccountId[]
  before: AccountId[]
  scores: Record<AccountId, TeamScore>
}

export interface TeamsState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
  /** Makes ids of teams and people that are never used twice. */
  nextId: number
  list: Team[]
}
