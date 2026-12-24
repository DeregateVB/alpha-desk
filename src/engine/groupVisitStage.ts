import {
  VISIT_DAYS,
  VISITS_KEPT,
  DAYS_PER_YEAR,
  TEAM_GROWTH_YEARS,
  TICKS_PER_DAY,
} from '../data/config'
import { VISIT_KINDS } from '../data/groupVisits'
import { VISIT_CHANCE, VISIT_SKILL } from '../data/skillCurves'
import type {
  CompanyId,
  CompanyState,
  GameModifiers,
  GameState,
  GroupVisit,
  KeyPerson,
  VisitTaskId,
} from '../types/game'
import { decide, readCurve, type Option } from './decision'
import { getBranch, getRoom } from './factory'
import { getPlainCosts, getVisitHelp, getVisitSaving } from './groupVisits'
import { getHandledGrowth } from './growth'
import { getLineDemand } from './products'
import { getUsualResearch } from './research'
import { hashText, nextUniform } from './rng'
import { canDo } from './staffTasks'
import { getSubsidiaries } from './subsidiaries'

/**
 * What happens every day with the visits of `groupVisits.ts`. Whether heads go, where, and
 * how much it helps depends on them.
 */

/** How much more a company could sell, as a share. */
const getGrowthRoom = (company: CompanyState): number => {
  const { factory, lines, demandAnnual, revenueAnnual } = company
  if (!factory) return Math.max(0, Math.log(demandAnnual / revenueAnnual)) || 0
  return lines.reduce((sum, line) => {
    const { marketAnnual } = getBranch(factory, line.goodId)
    return sum + line.share * getRoom(getLineDemand(company, line), marketAnnual)
  }, 0)
}

/** What help is worth to a company per year, in dollars. */
const VALUES: Readonly<Record<VisitTaskId, (company: CompanyState, strength: number) => number>> = {
  costTrick: (company, strength) => getPlainCosts(company) * strength,
  lendTeam: (company, strength) => {
    const handled = getHandledGrowth(company)
    const more = Math.max(0, Math.min(getGrowthRoom(company), handled * (1 + strength)) - handled)
    return more * Math.max(0, company.netMargin) * company.revenueAnnual * TEAM_GROWTH_YEARS
  },
  shareKnowHow: (company, strength) =>
    getUsualResearch(company) * (company.departments.research?.effort ?? 0) * strength,
}
const TASKS = Object.keys(VALUES) as VisitTaskId[]

/** Visits come to an end, and the last ones are remembered. */
function follow(company: CompanyState, tick: number): CompanyState {
  if (!company.visits?.some(({ isOver }) => !isOver)) return company
  const saved = getVisitSaving(company) / DAYS_PER_YEAR
  const visits = company.visits.map((visit): GroupVisit => {
    if (visit.isOver) return visit
    const after = visit.taskId === 'costTrick' ? { ...visit, saved: visit.saved + saved } : visit
    return tick >= visit.untilTick ? { ...after, isOver: true } : after
  })
  const over = visits.filter(({ isOver }) => isOver).slice(0, VISITS_KEPT)
  return { ...company, visits: [...visits.filter(({ isOver }) => !isOver), ...over] }
}

export const getTask = (person: KeyPerson): VisitTaskId | undefined => TASKS.find((task) => canDo(person, task))

/** Chance per market day that a head at home sets out. */
export const getVisitChance = ({ skill }: KeyPerson): number => readCurve(VISIT_CHANCE, skill)

/** How much a visitor changes, as a share. */
export const getVisitStrength = (taskId: VisitTaskId, { skill }: KeyPerson): number =>
  VISIT_KINDS[taskId].most * readCurve(VISIT_SKILL, skill)

/** Once per market day heads who are at home may set out. */
export function runGroupVisits(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const companies = { ...state.companies }
  for (const [id, company] of Object.entries(companies)) {
    if (company.visits) companies[id] = follow(company, state.tick)
  }
  let next: GameState = { ...state, companies }

  const groups = getSubsidiaries(state)
  const away = new Set(
    Object.values(companies).flatMap(({ visits = [] }) =>
      visits.flatMap(({ personId, isOver }) => (isOver ? [] : [personId])),
    ),
  )
  for (const { id: homeId, company: home } of groups) {
    for (const person of Object.values(home.management?.team ?? {})) {
      const taskId = getTask(person)
      if (!taskId || away.has(person.id)) continue
      // A number of their own, so that visits never change the luck of anything else.
      const luck = nextUniform(hashText(`visit:${homeId}:${person.id}:${state.tick}`))
      if (luck.value >= getVisitChance(person)) continue
      const strength = getVisitStrength(taskId, person)
      const sisters = groups.filter(({ company }) => company.ownerId === home.ownerId)
      const options = [home.ownerId, ...sisters.map(({ id }) => id)].flatMap((id): Option<CompanyId>[] => {
        const target = id === null || id === homeId ? undefined : next.companies[id]
        // Two who show the same thing at once would only repeat each other.
        if (id === null || !target || getVisitHelp(target, taskId) > 0) return []
        const value = (VALUES[taskId](target, strength) * VISIT_DAYS) / DAYS_PER_YEAR
        return value > 0 ? [{ choice: id, value, scale: value }] : []
      })
      const targetId = decide(luck.rngState, options, person.skill).picked?.choice
      const target = targetId === undefined ? undefined : next.companies[targetId]
      if (targetId === undefined || !target) continue
      const visit: GroupVisit = {
        taskId,
        personId: person.id,
        name: person.name,
        fromName: home.name,
        untilTick: state.tick + VISIT_DAYS * TICKS_PER_DAY,
        strength,
        saved: 0,
        isOver: false,
      }
      const visited = { ...target, visits: [visit, ...(target.visits ?? [])] }
      next = { ...next, companies: { ...next.companies, [targetId]: visited } }
    }
  }
  return next
}
