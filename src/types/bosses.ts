import type { CompanyId } from './company'
import type { ManagementDuty } from './subsidiaries'

/** The people who run a listed company that is on its own. */

/** What somebody below the CEO is there for. */
export type BossDuty = ManagementDuty | 'sales'

/** `ceo`, or the id of a `BossPost`. */
export type BossPostId = string

/** Static registry entry: a job below the CEO. */
export interface BossPost {
  id: BossPostId
  name: string
  /** What the company does better or worse because of them. */
  description: string
  duty: BossDuty
}

export interface Boss {
  id: string
  name: string
  /** 1 to 99. Nobody sees it. */
  skill: number
  /** As for a `CompanyLeader`. The rest of their character follows from the id. */
  boldness: number
  /** When they got the job that they have now. */
  sinceTick: number
  /** Name and yearly sales of the last company they left. Missing: it is their first job here. */
  from?: { name: string; salesAnnual: number }
}

/** Why somebody got a job, or left it. The words are in `src/data/bosses.ts`. */
export type BossReason =
  | 'found'
  | 'better'
  | 'famous'
  | 'friend'
  | 'fresh'
  | 'losses'
  | 'strain'
  | 'shrinking'
  | 'left'

export interface BossChange {
  tick: number
  postId: BossPostId
  /** Who has the job now. Null: nobody yet. */
  name: string | null
  /** Who had it. Null: nobody. */
  before: string | null
  reason: BossReason
  /** Where the new one came from. `inside`: from the same company. */
  source: 'inside' | 'new' | 'free' | 'poached' | null
  /** The other company in it, for somebody who came from one or went to one. */
  other?: string
}

export interface BossTeam {
  ceo: Boss
  /** By the id of the job. The CEO does the rest on the side. */
  team: Record<BossPostId, Boss>
  /** Yearly sales when the CEO began. */
  startSales: number
  /** When the board looks at the CEO again. In trouble it does not wait for that. */
  boardTick: number
  /** When the CEO looks at the team again. */
  reviewTick: number
  /** What the head of finance saves compared with others, as a share of the usual profit. */
  saves: number
  /** The newest first. */
  log: BossChange[]
}

/** Somebody without a job, for a while. */
export interface FreeBoss {
  boss: Boss
  /** What they did last. */
  postId: BossPostId
  untilTick: number
}

export interface BossesState {
  free: FreeBoss[]
  /** Numbers the people, so that everyone has an id of their own. */
  nextId: number
}

/** Somebody who could get a job, wherever they come from. */
export interface BossCandidate {
  boss: Boss
  source: 'inside' | 'new' | 'free' | 'poached'
  /** Where they work now, and as what. */
  employer?: { id: CompanyId; postId: BossPostId }
}
