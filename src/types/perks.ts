import type { Leanings } from '../engine/decision'
import type { FactoryModifiers } from './factory'
import type { GameModifiers } from './state'
import type { CompanyModifiers } from './subsidiaries'

/** Everything that changes how a person works: skill steps, born traits, items and abilities. */

/** Bonuses for one person only, produced by `getPersonModifiers(member)`. */
export interface PersonModifiers {
  outputMult: number
  xpMult: number
  burnoutRateMult: number
  salaryMult: number
  bookLimitMult: number
  /** Most of the budget that a trader puts into one asset. */
  positionShareMult: number
  /** How far a trader falls for hype. */
  temptationMult: number
  /** How much an analyst helps the traders who cover the same assets. */
  researchMult: number
  /** How much a risk officer worries about large and wild positions. */
  cautionMult: number
  /** How many of the orders a risk officer checks, with the same attention. */
  watchMult: number
  /** How much better a risk officer is while the market falls. */
  crisisMult: number
  /** How long nobody may buy again what a risk officer closed. */
  stopDaysMult: number
  /** What each cleaner gets done under an office manager. */
  cleaningMult: number
  /** How much people get out of the time of an office manager. */
  hostMult: number
  /** How fast everybody recovers on a break while this office manager is there. */
  breakMult: number
  /** What the office costs while this office manager runs it. */
  rentMult: number
  /** How much sooner this dealmaker finds blocks of shares. */
  findDealMult: number
  /** The same for companies that are not on the stock market, and how soon they get there. */
  earlyDealMult: number
  /** How much more this dealmaker gets a seller to take off the price. */
  haggleMult: number
  /** How much this systems engineer gets out of the machines that place orders. */
  machineMult: number
  /** How well their programs know the rules of the house. */
  careMult: number
  /** How fast they try out other numbers. */
  testMult: number
  /** How much sooner new clients come while this client manager looks for them. */
  meetMult: number
  /** What this client manager gets on top when they bargain. */
  dealMult: number
  /** How much less clients ask for when this client manager looks after them. */
  patienceMult: number
  /** What a trader loses by clumsy orders. */
  slipMult: number
  /** How long a trader studies something before the order. */
  lookMult: number
  /** How many stocks a trader follows at once. */
  breadthMult: number
  /** How many things a trader can study at the same time, before it is rounded down. */
  channelMult: number
  /** How closely a trader studies it: more clues come to mind, and they add them up better. */
  studyMult: number
  /** How well an analyst hears and judges news. */
  newsMult: number
  /** How well an analyst judges unknown companies. */
  scoutMult: number
  /** How often special moments happen, once the level has opened them. */
  momentMult: number
  /** How much faster a student learns, once the level allows to teach. */
  teachingMult: number
  /** How many people an HR manager meets before they invite one. */
  inviteMult: number
  /** How much more often a recruit who comes is born with something that everybody talks about. */
  starMult: number
  /** How much comes out when they talk to people. */
  insightMult: number
  /** How much money a desk leader moves with their attention. */
  backingMult: number
  /** How much traders learn from the attention of a desk leader, an analyst or a risk officer, and anybody from that of an HR manager. */
  coachingMult: number
  /** How often a desk leader, an analyst or a risk officer thinks again about whom they help. */
  reviewMult: number
  /** What it brings that an analyst and a trader know each other. */
  bondMult: number
  /** How much comes out of the time that analysts keep for work of their own. */
  digMult: number
  /** Results on each scope. */
  macroFocusMult: number
  sectorFocusMult: number
  tickerFocusMult: number
}

export interface Perk {
  id: string
  /** `type` is what everyone of an archetype has. */
  kind: 'skill' | 'line' | 'item' | 'trait' | 'type' | 'title' | 'book'
  name: string
  description: string
  modifiers: Partial<PersonModifiers>
  /** What it does for the whole firm while the person is at work. */
  firmModifiers?: Partial<GameModifiers>
  /** What it does for the factory that the person works in. */
  factoryModifiers?: Partial<FactoryModifiers>
  /** What it does for the subsidiary that the person helps to run. */
  companyModifiers?: Partial<CompanyModifiers>
  /** Something that others cannot do at all. See `src/data/abilities.ts`. */
  ability?: AbilityId
  /** What it draws the person to, whatever it is worth. */
  leanings?: Leanings
  sees?: Sees
  /** What it does on top at certain moments. */
  parts?: readonly PerkPart[]
}

/** Skill points on top for single signals that a trader reads, by the id in `SIGNALS`. May be less than 0. */
export type Sees = Readonly<Record<string, number>>

/** Moments in which a part of a perk counts. See `src/data/situations.ts`. */
export type SituationId = 'marketUp' | 'marketDown' | 'waited' | 'winning' | 'losing' | 'fresh' | 'tired' | 'quiet' | 'crowded'

/** A building block of a perk: what it does, and when. */
export interface PerkPart {
  when: SituationId
  modifiers?: Partial<PersonModifiers>
  leanings?: Leanings
  sees?: Sees
}

export type AbilityId = 'secondOrder' | 'onTheWire' | 'helpingHands' | 'overreaches' | 'redStamp' | 'fireAxe' | 'addressBook' | 'armchair' | 'schoolReport' | 'wallPlanner' | 'bunchOfKeys' | 'businessCards' | 'guestBook' | 'chessClock' | 'invitation' | 'luckyCoin' | 'secondScreen' | 'blueprint' | 'redSwitch' | 'byModel' | 'addsToWinners' | 'smallOrders' | 'tradesOptions'

/** From the usual to the rarest. `src/data/rarities.ts` says what each means. */
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythical'

/** From worst to best. `TRAIT_RARITIES` says what each means. */
export type TraitRarity = 'flaw' | Rarity

/** Static registry entry: something a person is born with. */
export interface Trait extends Perk {
  kind: 'trait'
  rarity: TraitRarity
  /** A person has at most one trait of each theme. */
  theme: string
  /** Who can have it. Everyone if it is missing. */
  roles?: readonly string[]
  /** Always hidden at first. Others only sometimes, by `hideChance`. */
  isSecret?: true
}

/** Something at work that is counted for each person. `FEATS` in `items.ts` says how. */
export type FeatId =
  | 'downturnDays'
  | 'burnouts'
  | 'level'
  | 'profit'
  | 'closedTrades'
  | 'bigWins'
  | 'bigLosses'
  | 'rightStories'
  | 'rightStops'
  | 'backedWins'
  | 'cleanDays'
  | 'deliveryDays'
  | 'cleanPlantDays'
  | 'moments'
  | 'paidClients'
  | 'goodDeals'
  | 'goodHolds'
  | 'closedOutages'
  | 'longWaits'
  | 'bestStreak'
  | 'downturnWins'
  | 'smallWins'
  | 'deliveries'
  | 'ruleWins'

/** Static registry entry: something a person gets for what they went through. */
export interface PersonalItem extends Perk {
  kind: 'item'
  rarity: Rarity
  /** There is only one in the world. Nobody else can earn it while its owner works for the player. */
  isUnique?: boolean
  /** Who can earn it: roles of the staff, or jobs in the factory. All staff if it is missing. */
  roles?: readonly string[]
  /** It is earned once this feat has been counted `goal` times. */
  feat: FeatId
  goal: number
}

/** One step of a skill tree. */
export interface SkillStep extends Perk {
  kind: 'skill'
  /** In skill points. */
  cost: number
  /** The last step of a branch. Plans leave it until all their ordinary steps are done. */
  isMastery?: boolean
  /** A person can learn only one of the steps in a row that have the same choice. */
  choice?: string
}

/** A direction in which a person can grow. */
export interface SkillBranch {
  id: string
  name: string
  /** What it is good for, and when. */
  description: string
  /** Learned in this order. */
  steps: readonly SkillStep[]
}

/** Static registry entry: a branch that some people find in themselves at work. */
export interface SkillLine extends SkillBranch {
  /** How seldom it is drawn, as for traits. */
  rarity: Exclude<TraitRarity, 'flaw'>
  /** Trees of the people who can have it. */
  roles: readonly string[]
}

/** Static registry entry: everything that people of one role can learn. */
export interface SkillTree {
  branches: readonly SkillBranch[]
}

/** Ids of branches, in the order they are learned. Empty: the player decides. */
export type SkillPlan = string[]

/** Anyone who can learn from a skill tree. */
export interface Learner {
  id: string
  /** Names the tree in `SKILL_TREES`: a staff role, or a job in a factory. */
  role: string
  level: number
  /** Skill points on top of what the level brings. Only the dev console gives them. */
  giftedPoints?: number
  /** Ids of what they were born with. Never changes. */
  traits?: readonly string[]
  /** Ids of what they learned, and of whatever else they have. */
  perks: string[]
  skillPlan: SkillPlan
  /** Id of the skill line they have found in themselves. Null or missing until then. */
  line?: string | null
}

/** What has to be true before somebody gets a title or finds a book. Counted once per market day. */
export interface HonourNeeds {
  /** Feat counts that must be reached, all of them. */
  needs: Partial<Record<FeatId, number>>
  /** The firm is in this office or a larger one. */
  office?: string
  /** They have a mythical item. */
  mythicalItem?: boolean
  /** Five or more people of the firm were born legendary or blessed. */
  starRoster?: boolean
}

/** Earned at work, never rolled on hire. Hidden until it is earned, and then it stays. */
export interface TitlePerk extends Perk, HonourNeeds {
  kind: 'title'
  rarity: Rarity
  roles: readonly string[]
}

/** A tome that somebody comes across. It opens a branch that only they can learn. */
export interface SkillBook extends Perk, HonourNeeds {
  kind: 'book'
  rarity: Rarity
  roles: readonly string[]
  /** The steps of its own small line. Empty if it opens something else. */
  steps: readonly SkillStep[]
  /** Opens this skill line as a second one. */
  unlocksLine?: string
  /** Opens one more line, another one for each person. */
  extraLine?: boolean
}
