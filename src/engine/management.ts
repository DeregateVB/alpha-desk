import {
  APPLICANT_SKILL,
  CEO_WAGE,
  DAYS_PER_YEAR,
  MANAGEMENT_WAGE,
  MANAGER_HIRE_COST,
  MAX_SKILL,
  MIN_SKILL,
  QUALITY_STRENGTH,
  RESEARCH_HORIZON_YEARS,
  SIDE_JOB_SKILL,
  TEAM_APPLICANTS,
  TEAM_GROWTH_YEARS,
  TEAM_REVIEW_DAYS,
  TICKS_PER_DAY,
} from '../data/config'
import { MANAGEMENT_POSTS } from '../data/management'
import { FIRST_NAMES, LAST_NAMES } from '../data/recruits'
import { PRODUCTION_COSTS } from '../data/skillCurves'
import type {
  CompanyLeader,
  CompanyModifiers,
  CompanyState,
  GameState,
  KeyPerson,
  ManagementDuty,
  ManagementPost,
  ManagementState,
} from '../types/game'
import { getBossSkill } from './bosses'
import { getResults } from './company'
import { decide, readCurve, type Option } from './decision'
import { getHandledGrowth } from './growth'
import { createKeyPerson, getKeySalary, learnForADay } from './keyPeople'
import { getPerks } from './person'
import { getAppeal } from './quality'
import { getResearchCost, getUsualResearch } from './research'
import { nextGaussian, nextUniform } from './rng'
import { getOwnPath, getSkillTree } from './skillTree'
import { stackModifiers } from './stacking'
import { canDo } from './staffTasks'
import { onlyOn } from './switches'

/**
 * The people who run a subsidiary. The CEO is the only one that the owner picks. They
 * choose the others, and decide what those learn, with `decide`. So a good CEO ends up
 * with a good team, and a bad one does not notice that something is wrong.
 */

/** Names the skill tree of a CEO. */
export const CEO_ROLE = 'ceo'

export const getManagers = ({ ceo, team }: ManagementState): KeyPerson[] => [
  ceo,
  ...Object.values(team),
]

// What they do for the company --------------------------------------------------

const BASE_COMPANY_MODIFIERS: Readonly<CompanyModifiers> = {
  costMult: 1,
  growthMult: 1,
  researchPriceMult: 1,
  supplyMult: 1,
  teamSkillMult: 1,
  teamWageMult: 1,
}

/** Asked many times a day. The people are replaced when one changes, never edited. */
const known = new WeakMap<ManagementState, Readonly<CompanyModifiers>>()

/** The only place where the bonuses of a subsidiary are combined. */
export function getManagementModifiers({ management }: CompanyState): Readonly<CompanyModifiers> {
  if (!management) return BASE_COMPANY_MODIFIERS
  const before = known.get(management)
  if (before) return before
  const parts = getManagers(management).flatMap((person) =>
    getPerks(person).flatMap(({ companyModifiers }) => companyModifiers ?? []),
  )
  const result = stackModifiers(BASE_COMPANY_MODIFIERS, parts)
  known.set(management, result)
  return result
}

/** How well a job is done, by whoever has it or by the CEO on the side. Null: no such team. */
export function getDutySkill(company: CompanyState, duty: ManagementDuty): number | null {
  const { management } = company
  if (!management) return getBossSkill(company, duty)
  const post = onlyOn('job', MANAGEMENT_POSTS).find((entry) => entry.duty === duty)
  const person = post && management.team[post.id]
  return person?.skill ?? Math.max(MIN_SKILL, management.ceo.skill * SIDE_JOB_SKILL)
}

export function getManagementWages(company: CompanyState): number {
  if (!company.management) return 0
  const { ceo, team } = company.management
  const wages = Object.values(team).reduce((sum, person) => sum + getKeySalary(person), 0)
  return getKeySalary(ceo) + wages * getManagementModifiers(company).teamWageMult
}

/** What making its products costs, compared with usual, by who runs it. */
export const getCostLevel = (company: CompanyState): number =>
  getManagementModifiers(company).costMult * (1 + readCurve(PRODUCTION_COSTS, getDutySkill(company, 'costs') ?? 0))

/** Per year, with what the head of production saves. Can be below 0. */
export function getManagementCosts(company: CompanyState): number {
  if (!company.management) return 0
  const plainCosts = company.revenueAnnual * (1 - company.netMargin)
  return getManagementWages(company) + plainCosts * (getCostLevel(company) - 1)
}

// People ------------------------------------------------------------------------

const getUsualWage = (skill: number): number =>
  Math.round((MANAGEMENT_WAGE.base * Math.exp(MANAGEMENT_WAGE.growth * skill)) / 1000) * 1000

function findName(rngState: number): { rngState: number; name: string } {
  const first = nextUniform(rngState)
  const last = nextUniform(first.rngState)
  const pick = (names: readonly string[], roll: number) => names[Math.floor(roll * names.length)]
  return {
    rngState: last.rngState,
    name: `${pick(FIRST_NAMES, first.value)} ${pick(LAST_NAMES, last.value)}`,
  }
}

/** Whoever ran the company until now stays, and builds a team. */
export function createManagement(
  id: string,
  leader: CompanyLeader | null,
  tick: number,
  seed: number,
  /** Of whoever ran it, if anybody knows. */
  knownName?: string,
): ManagementState {
  const { rngState, name: anyName } = findName(seed)
  const name = knownName ?? anyName
  const skill = leader?.skill ?? APPLICANT_SKILL.mean
  const salaryAnnual = getUsualWage(skill) * CEO_WAGE
  const ceo = createKeyPerson({ id: `${id}-ceo`, name, skill, salaryAnnual }, CEO_ROLE)
  return { ceo, team: {}, reviewTick: tick, rngState }
}

/** The new CEO looks at the team at once. */
export const replaceCeo = (company: CompanyState, ceo: KeyPerson, tick: number): CompanyState =>
  company.management
    ? { ...company, management: { ...company.management, ceo, reviewTick: tick } }
    : company

// What the CEO decides -----------------------------------------------------------

/**
 * What the company is worth per year with the people it has, to compare teams. It asks
 * the normal rules, so whatever a person or a skill step changes counts by itself.
 */
export function getYearlyWorth(state: GameState, company: CompanyState): number {
  const { revenueAnnual, netMargin, demandAnnual, lines } = company
  const margin = Math.max(0, netMargin) * revenueAnnual
  const room = Math.max(0, Math.log(demandAnnual / revenueAnnual)) || 0
  const growth = margin * Math.min(room, getHandledGrowth(company)) * TEAM_GROWTH_YEARS
  const skill = getDutySkill(company, 'research') ?? MIN_SKILL
  const research = lines.reduce((sum, line) => {
    const cost = getResearchCost(state.goods, company, line, skill)
    if (!(cost > 0)) return sum
    // How wanted a level is right now does not matter for people who stay for years.
    const gain = QUALITY_STRENGTH * (getAppeal(line.technology + 1) - getAppeal(line.technology))
    const levels = (line.share * getUsualResearch(company)) / cost
    return sum + levels * gain * line.share * margin * RESEARCH_HORIZON_YEARS
  }, 0)
  return getResults(state, company, 0).profitAnnual + growth + research
}

/** The company as if someone, or nobody, had a job in the team. */
export const withPerson = (
  company: CompanyState,
  management: ManagementState,
  postId: string,
  person: KeyPerson | null,
): CompanyState => {
  const { [postId]: _before, ...others } = management.team
  const team = person ? { ...others, [postId]: person } : others
  return { ...company, management: { ...management, team } }
}

/** The branch that helps most here, as far as the CEO can tell, and then the others. */
function planSkills(
  state: GameState,
  company: CompanyState,
  management: ManagementState,
  postId: string,
  person: KeyPerson,
): { rngState: number; person: KeyPerson } {
  const { branches } = getSkillTree(person.role)
  const values = branches.map((branch) => {
    const perks = getOwnPath(person, branch).map(({ id }) => id)
    return getYearlyWorth(state, withPerson(company, management, postId, { ...person, perks }))
  })
  const worst = Math.min(...values)
  const scale = Math.max(...values) - worst
  const options = branches.map(({ id }, index): Option<string> => {
    // Above 0, because one of them has to come first.
    return { choice: id, value: (values[index] ?? worst) - worst + scale, scale }
  })
  const { rngState, picked } = decide(management.rngState, options, management.ceo.skill)
  const first = picked?.choice ?? branches[0]?.id
  const skillPlan = branches.map(({ id }) => id).sort((a, b) => Number(b === first) - Number(a === first))
  return { rngState, person: { ...person, skillPlan } }
}

/** The CEO meets a few people for one job, and takes the best if that beats who is there. */
function reviewPost(
  state: GameState,
  company: CompanyState,
  management: ManagementState,
  post: ManagementPost,
  number: string,
): ManagementState {
  let { rngState } = management
  const current = management.team[post.id] ?? null
  const today = getYearlyWorth(state, { ...company, management })
  const getValue = (person: KeyPerson | null) =>
    getYearlyWorth(state, withPerson(company, management, post.id, person)) - today
  const { teamSkillMult } = getManagementModifiers({ ...company, management })

  const options: Option<KeyPerson | null>[] = []
  if (current) {
    options.push({ choice: null, value: getValue(null), scale: getKeySalary(current) })
  }
  for (let i = 0; i < TEAM_APPLICANTS; i++) {
    const talent = nextGaussian(rngState)
    const { rngState: next, name } = findName(talent.rngState)
    rngState = next
    // The wage follows from what others see in them, so a good name finds more for less.
    const seen = APPLICANT_SKILL.mean + APPLICANT_SKILL.spread * talent.value
    const skill = Math.round(Math.min(MAX_SKILL, Math.max(MIN_SKILL, seen * teamSkillMult)))
    const salaryAnnual = getUsualWage(Math.min(MAX_SKILL, Math.max(MIN_SKILL, seen)))
    const id = `${post.id}-${number}-${i}`
    const person = createKeyPerson({ id, name, skill, salaryAnnual }, post.id)
    options.push({
      choice: person,
      value: getValue(person) - salaryAnnual * MANAGER_HIRE_COST,
      scale: salaryAnnual,
    })
  }
  const decision = decide(rngState, options, management.ceo.skill)
  const reviewed = { ...management, rngState: decision.rngState }
  if (!decision.picked) return reviewed
  const { choice } = decision.picked
  if (!choice) return withPerson(company, reviewed, post.id, null).management ?? reviewed
  const planned = planSkills(state, company, reviewed, post.id, choice)
  const next = { ...reviewed, rngState: planned.rngState }
  return withPerson(company, next, post.id, planned.person).management ?? next
}

/** Everyone who runs a subsidiary learns for one market day, or a share of it. */
export function learnInTeam(company: CompanyState, share = 1): CompanyState {
  if (!company.management) return company
  const { ceo, team } = company.management
  const management: ManagementState = {
    ...company.management,
    ceo: learnForADay(ceo, share),
    team: Object.fromEntries(
      Object.entries(team).map(([id, person]) => [id, learnForADay(person, share)]),
    ),
  }
  return { ...company, management }
}

/** One market day: everyone learns, and now and then the CEO looks at the team. */
export function runManagement(state: GameState, company: CompanyState): CompanyState {
  let { management } = learnInTeam(company)
  if (!management) return company
  if (state.tick >= management.reviewTick) {
    for (const post of canDo(management.ceo, 'pickTeam') ? onlyOn('job', MANAGEMENT_POSTS) : []) {
      management = reviewPost(state, company, management, post, String(state.tick))
    }
    management = { ...management, reviewTick: state.tick + TEAM_REVIEW_DAYS * TICKS_PER_DAY }
  }
  const boldness = company.leader?.boldness ?? 0.5
  return { ...company, management, leader: { skill: management.ceo.skill, boldness } }
}

export const getReviewDays = ({ reviewTick }: ManagementState, tick: number): number =>
  Math.min(DAYS_PER_YEAR, Math.max(0, Math.ceil((reviewTick - tick) / TICKS_PER_DAY)))
