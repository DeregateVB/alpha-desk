import type { RivalStanceId } from '../data/rivalStances'
import type { StaffMember } from './staff'
import type { GameState } from './state'

/** Other trading firms. Each is run by its founder with the same people, rules and stock market as the firm of the player. */

/**
 * What belongs to one trading firm, and not to the world that all of them share. A slice that a
 * rival needs is one word here and one in `OWN` in `rivalFirm.ts`.
 */
export type FirmSlice =
  | 'rngState'
  | 'accounts'
  | 'staff'
  | 'desk'
  | 'office'
  | 'influence'
  | 'proof'
  | 'staffReports'
  | 'backing'
  | 'attention'
  | 'mistakes'
  | 'memories'
  | 'focus'
  | 'knowledge'
  | 'insight'
  | 'risk'
  | 'rooms'
  | 'tips'
  | 'moments'
  | 'lifeGoals'

export type RivalFirm = Pick<GameState, FirmSlice>

/** How the player knows somebody: never hired them, or was their boss once. */
export type RivalTie = 'turnedDown' | 'worked'

/** What happened in a rival firm. The words are in `src/data/rivals.ts`. */
export type RivalEventKind = 'careful' | 'eased' | 'emboldened' | 'opened' | 'joined' | 'replaced' | 'letGo' | 'left' | 'course' | 'moved' | 'gear' | 'star' | 'stayed'

export interface RivalEvent {
  tick: number
  kind: RivalEventKind
  name: string
  /** Whoever had the seat before, or the name of a course. */
  other?: string
  /** What the founder says about it, or whoever it is about. */
  reason?: string
}

export interface RivalMoment {
  tick: number
  worth: number
  /** What the firm of the player was worth then. */
  players: number
}

export interface Rival {
  id: number
  name: string
  founderName: string
  openedTick: number
  /** When the founder looks at the firm again. */
  nextTick: number
  /** How they read the times. Missing: as usual. */
  stance?: RivalStanceId
  firm: RivalFirm
  /** The most it was ever worth. The founder lives on a part of what is above it. */
  best: number
  paidToFounder: number
  /** People there whom the player knows, by id. */
  ties: Record<string, RivalTie>
  /** Who said no to the player, and until when they do not want to hear more about it. */
  asked: Record<string, number>
  /** People who are known as a star already. */
  starIds: string[]
  /** Oldest first. */
  history: RivalMoment[]
  /** Newest first. */
  log: RivalEvent[]
}

/** Somebody who had a job, or was not picked for one, and could be hired by another firm. They keep what they have learned. */
export interface JobHunter {
  member: StaffMember
  hireCost: number
  /** Missing for people of a rival, whom the player does not know. */
  tie?: RivalTie
  untilTick: number
}

export interface RivalsState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
  /** Makes ids of firms and people that are never used twice. */
  nextId: number
  list: Rival[]
  /** When the next firm opens, while there are too few. */
  nextOpeningTick: number
  hunters: JobHunter[]
}
