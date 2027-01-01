import { MASTERY_PER_RANK } from '../../data/mastery'
import { getMasteryRank, getRankStart, getStatTier, overflowStatCurve } from '../mastery'
import { HONOURS_BY_ID } from '../../data/honours'
import { ABILITIES } from '../../data/abilities'
import { CLEAR_OPINION, MAX_SKILL } from '../../data/config'
import { ITEMS_BY_ID } from '../../data/items'
import type { PotentialRank } from '../../data/potentialRanks'
import { POTENTIAL_RANKS } from '../../data/potentialRanks'
import { RARITIES } from '../../data/rarities'
import { ARCHETYPES_BY_ID, SKILL_LABELS, SKILL_NOTES } from '../../data/staff'
import { TRAIT_RARITIES } from '../../data/traits'
import type {
  GameState,
  Learner,
  Rarity,
  SkillBranch,
  SkillPlan,
  StaffCandidate,
  StaffMember,
  TraitRarity,
} from '../../types/game'
import { getItemSlots, getNextPointLevel, getNextSlotLevel } from '../experience'
import { getInsight, getInsightShare } from '../insight'
import type { ItemOwner } from '../items'
import { FEATS, getItemsInUse, getPossibleItems, isInUse } from '../items'
import type { PotentialGuess } from '../potential'
import { getPotentialGuess, getPotentialRank, getPotentialShare } from '../potential'
import { canFindLine, findLine } from '../skillLines'
import {
  getNextSteps,
  getOwnBranches, getSkillTree,
  getPointsIn,
  getSkillPoints,
  getStages,
  getUsualPlan,
  hasLearned,
} from '../skillTree'
import type { Born } from '../traits'
import { getKnownTraits, getPossibleTraits } from '../traits'
import type { BonusView } from './bonuses'
import { getPerkBonuses } from './bonuses'

/** What everyone has who learns: skills, skill trees, born perks, potential and items. */

export interface SkillView {
  label: string
  value: number
  /** 0 to 1. */
  share: number
  /** 1 up to 99, 2 up to 199, 3 above. */
  tier: 1 | 2 | 3
  /** Grows fastest. */
  primary: boolean
  /** What it is good for. */
  note: string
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
  /** Of their job, found in themselves, or out of a book. */
  group: 'job' | 'line' | 'book'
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

/** What a skill past 99 is worth, and what the next rank brings on top. */
function describeMastery(value: number): string {
  const rank = getMasteryRank({ value })
  if (rank === 0) return ''
  const next = getRankStart(rank + 1)
  const study = (at: number) => `${Math.round((MASTERY_PER_RANK.studyMult ?? 0) * at * 100)}%`
  return `Counts as ${Math.round(overflowStatCurve(value))} in the work. Mastery rank ${rank}: studies ${study(rank)} more closely. At ${next}: ${study(rank + 1)}.`
}

export function getSkillViews(person: StaffCandidate | StaffMember): SkillView[] {
  const primary = ARCHETYPES_BY_ID.get(person.archetypeId)?.primarySkill
  return (Object.entries(person.skills) as [keyof typeof SKILL_LABELS, number][]).map(
    ([skill, value]) => ({
      label: SKILL_LABELS[skill],
      value,
      share: Math.min(1, value / MAX_SKILL),
      tier: getStatTier(value),
      primary: skill === primary,
      note: value > MAX_SKILL ? `${SKILL_NOTES[skill]}. ${describeMastery(value)}` : SKILL_NOTES[skill],
    }),
  )
}

/** The tree of anyone who can learn. `cash` and `priceOf` are for resets. */
export function getSkillTreeView(
  member: Learner,
  cash: number,
  priceOf: (branch: SkillBranch) => number,
): SkillTreeView {
  const { free, total } = getSkillPoints(member)
  const line = findLine(member)
  const tree = getSkillTree(member.role).branches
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
        group: line?.id === branch.id ? ('line' as const) : tree.includes(branch) ? ('job' as const) : ('book' as const),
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

/** Title perks and books that a person has earned, in the order they came. */
export const getHonourViews = ({ role, perks }: Pick<Learner, 'role' | 'perks'>): TraitView[] =>
  perks.flatMap((id) => {
    const honour = HONOURS_BY_ID.get(id)
    if (!honour) return []
    return [{
      id,
      name: honour.name,
      description: honour.description,
      rarity: honour.rarity,
      rarityName: `${honour.kind === 'title' ? 'Title' : 'Book'}, ${RARITIES[honour.rarity].name.toLowerCase()}`,
      isIdle: !honour.roles.includes(role),
      bonuses: getPerkBonuses(honour),
    }]
  })

const getTraitViews = (person: Born, days: number): TraitView[] =>
  getKnownTraits(person, days).map((trait) => ({
    id: trait.id,
    name: trait.name,
    description: trait.description,
    rarity: trait.rarity,
    rarityName: TRAIT_RARITIES[trait.rarity].name,
    isIdle: trait.roles !== undefined && !trait.roles.includes(person.role),
    // Only traders read what a perk makes somebody see (`points`), so nobody else is promised it.
    bonuses: getPerkBonuses(trait).filter(({ points }) => person.role === 'trader' || points === undefined),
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
