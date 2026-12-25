import {
  BOSS_COSTS,
  BOSS_PAY_SIZE,
  BOSS_SKILL_MEAN,
  BOSS_SKILL_SPREAD,
  CEO_PAY,
  DAYS_PER_YEAR,
  LEAD_FROM_SKILL,
  MAX_SKILL,
  MIN_SKILL,
  SALES_PART,
  SIDE_JOB_SKILL,
  TICKS_PER_DAY,
} from '../data/config'
import { BOSS_POSTS, BOSS_REASONS, CEO_POST, MIDDLE_INITIALS } from '../data/bosses'
import { FIRST_NAMES, LAST_NAMES } from '../data/recruits'
import type { Boss, BossChange, BossDuty, BossesState, BossTeam, CompanyState, GameState } from '../types/game'
import type { Leanings } from './decision'
import { createRolls, hashText, nextGaussian, nextUniform } from './rng'
import { isFeatureOn } from './switches'

/**
 * Facts about the people who run a listed company: how good and of what kind they are, and what
 * that does to the company. They change how well it works, never its price. Who gets a job is
 * decided in `bossStage.ts`.
 */

export const createBosses = (): BossesState => ({ free: [], nextId: 1 })

const POST_BY_DUTY: ReadonlyMap<BossDuty, string> = new Map(BOSS_POSTS.map(({ duty, id }) => [duty, id]))

export const getPostName = (postId: string): string =>
  postId === CEO_POST ? 'CEO' : (BOSS_POSTS.find(({ id }) => id === postId)?.name ?? postId)

/** How well a job is done, by whoever has it or by the CEO on the side. */
export const getPostSkill = ({ ceo, team }: Pick<BossTeam, 'ceo' | 'team'>, postId: string): number =>
  team[postId]?.skill ?? Math.max(MIN_SKILL, ceo.skill * SIDE_JOB_SKILL)

/** Null for a company that nobody knows the people of. Then its `leader` stands for all of them. */
export function getBossSkill({ bosses }: CompanyState, duty: BossDuty): number | null {
  const postId = POST_BY_DUTY.get(duty)
  return bosses && postId !== undefined && isFeatureOn('bosses') ? getPostSkill(bosses, postId) : null
}

/** How good its people are with customers. Null without a leader. */
export function getCustomerSkill(company: CompanyState): number | null {
  if (!company.leader) return null
  const sales = getBossSkill(company, 'sales') ?? company.leader.skill
  return (1 - SALES_PART) * company.leader.skill + SALES_PART * sales
}

/** Per year, compared with a usual head of finance. Below 0 it is waste. */
export const getBossSavings = ({ bosses, revenueAnnual, netMargin }: CompanyState): number =>
  (bosses?.saves ?? 0) * getUsualProfit({ revenueAnnual, netMargin })

export const getUsualProfit = ({ revenueAnnual, netMargin }: Pick<CompanyState, 'revenueAnnual' | 'netMargin'>): number =>
  Math.max(0, netMargin) * revenueAnnual

/** As a share of the usual profit. What one company saves, others waste, so it never lifts the whole market. */
export const getSavedShare = (skill: number, usualSkill: number): number => (BOSS_COSTS * (skill - usualSkill)) / MAX_SKILL

/** What they are drawn to when they choose. It never changes. */
export const getBossNature = ({ id, boldness }: Boss): Leanings => ({
  bold: 2 * boldness - 1,
  loyal: 2 * createRolls(`character-${id}`)() - 1,
})

/** What a job pays, compared with others. Larger companies pay more. Wages are part of the normal costs. */
export const getBossPay = ({ revenueAnnual }: CompanyState, postId: string): number =>
  Math.max(1, revenueAnnual) ** BOSS_PAY_SIZE * (postId === CEO_POST ? CEO_PAY : 1)

/** Somebody who was never heard of before. */
export function findBoss(rngState: number, id: string, tick: number): { rngState: number; boss: Boss } {
  const talent = nextGaussian(rngState)
  const nerve = nextUniform(talent.rngState)
  const skill = Math.round(BOSS_SKILL_MEAN + BOSS_SKILL_SPREAD * talent.value)
  return {
    rngState: nerve.rngState,
    boss: {
      id,
      name: createName(id, nerve.rngState),
      skill: Math.min(MAX_SKILL, Math.max(MIN_SKILL, skill)),
      boldness: nerve.value,
      sinceTick: tick,
    },
  }
}

/** Leading everybody is another job. So a great head of sales can be a poor CEO, and the other way round. */
export function asCeo(boss: Boss): Boss {
  const talent = BOSS_SKILL_MEAN + BOSS_SKILL_SPREAD * nextGaussian(hashText(`lead-${boss.id}`)).value
  const skill = Math.round(LEAD_FROM_SKILL * boss.skill + (1 - LEAD_FROM_SKILL) * talent)
  return { ...boss, skill: Math.min(MAX_SKILL, Math.max(MIN_SKILL, skill)) }
}

export function createName(id: string, seed: number): string {
  const roll = createRolls(`name-${id}-${seed}`)
  const pick = (names: ArrayLike<string>) => names[Math.floor(roll() * names.length)] ?? ''
  return `${pick(FIRST_NAMES)} ${pick(MIDDLE_INITIALS)}. ${pick(LAST_NAMES)}`
}

/** How bad things look from outside, from 0. Boards go by this, because nobody sees the skill of a CEO. */
export function getTrouble(state: GameState, id: string, company: CompanyState): { amount: number; reason: 'losses' | 'strain' | 'shrinking' } {
  const troubles = [
    { amount: (2 * company.lossDays) / DAYS_PER_YEAR, reason: 'losses' as const },
    { amount: Math.min(1, company.strain), reason: 'strain' as const },
    { amount: Math.min(1, Math.max(0, -(state.reports[id]?.growthAnnual ?? 0))), reason: 'shrinking' as const },
  ]
  return troubles.reduce((worst, trouble) => (trouble.amount > worst.amount ? trouble : worst))
}

// What anyone can look up ------------------------------------------------------------------

export interface BossView {
  postId: string
  post: string
  description: string
  /** Null: the CEO does it on the side. */
  name: string | null
  daysAgo: number | null
  /** The company they worked for before. */
  from: string | null
}

export interface BossesView {
  ceo: BossView
  /** Change of the yearly sales since the CEO began. 0.05 = +5%. */
  salesChange: number
  team: BossView[]
  changes: { key: string; daysAgo: number; text: string; reason: string }[]
}

const getDaysAgo = (now: number, tick: number): number => Math.max(0, Math.floor((now - tick) / TICKS_PER_DAY))

function describeChange({ postId, name, before, source, other }: BossChange): string {
  const post = getPostName(postId)
  const job = postId === CEO_POST ? post : post.toLowerCase()
  if (name === null) return `${before} leaves as ${job}${other ? ` and goes to ${other}` : ''}`
  const origin =
    source === 'inside' ? ', from its own team' : source === 'poached' && other ? `, hired away from ${other}` : other ? `, before at ${other}` : ''
  return before === null ? `${name} becomes ${job}${origin}` : `${name} replaces ${before} as ${job}${origin}`
}

/** Null while nobody is known. Never says how good somebody is: that shows only in the results. */
export function viewBosses({ tick }: GameState, { bosses, revenueAnnual }: CompanyState): BossesView | null {
  if (!bosses || !isFeatureOn('bosses')) return null
  const view = (postId: string, description: string, boss: Boss | undefined): BossView => ({
    postId,
    post: getPostName(postId),
    description,
    name: boss?.name ?? null,
    daysAgo: boss ? getDaysAgo(tick, boss.sinceTick) : null,
    from: boss?.from?.name ?? null,
  })
  return {
    ceo: view(CEO_POST, 'Picks the team, the suppliers and how much risk the company takes, and wins customers.', bosses.ceo),
    salesChange: bosses.startSales > 0 ? revenueAnnual / bosses.startSales - 1 : 0,
    team: BOSS_POSTS.map(({ id, description }) => view(id, description, bosses.team[id])),
    changes: bosses.log.map((change, i) => ({
      key: `${change.tick}-${change.postId}-${i}`,
      daysAgo: getDaysAgo(tick, change.tick),
      text: describeChange(change),
      reason: BOSS_REASONS[change.reason],
    })),
  }
}
