import {
  AWAY_SKILL,
  AWAY_STRETCH,
  FAR_AWAY_SKILL,
  LEADER_REACH,
  LEADER_STRETCH,
  MAX_SKILL,
  MIN_SKILL,
  SIDE_JOB_SKILL,
} from '../data/config'
import { KEY_POSTS } from '../data/keyPeople'
import type {
  FactoryDuty,
  FactorySite,
  FactoryState,
  KeyPerson,
  KeyPost,
  PlantTeam,
} from '../types/game'
import { getPlantModifiers } from './keyPeople'
import { getRegion, getRegionSites, getSiteLeader, HOME_REGION } from './regions'
import { onlyOn } from './switches'
import { hasAbility } from './abilities'

/**
 * Every site is a plant with a team of its own, and some jobs serve the whole company.
 * This file knows which plant is the main one, who does a duty where, and how the plants
 * add up. Nothing else may look for whoever does a job.
 */

export const createTeam = (): PlantTeam => ({ manager: null, keyPeople: {} })

/** For the player. Ids are never used twice, so a plant keeps its name. */
export const getPlantName = ({ id }: Pick<FactorySite, 'id'>): string => `Plant ${id}`

export const hasManager = ({ sites }: FactoryState): boolean =>
  sites.some(({ team }) => team.manager !== null)

/**
 * What the bank adds so that a factory gets its first manager. Nobody hires workers without one,
 * so a company that spent all its cash before could never earn anything again.
 */
export const getManagerLoan = (factory: FactoryState, cost: number, cash: number): number =>
  hasManager(factory) ? 0 : Math.max(0, cost - Math.max(0, cash))

/**
 * The largest plant with a manager, at home if there is one. Its people help out where nobody else is. If the
 * player ever picks it, their choice goes here. Undefined without any site.
 */
export function getMainSite({ sites }: FactoryState): FactorySite | undefined {
  const rank = (site: FactorySite): number[] => [
    site.team.manager ? 1 : 0,
    site.status === 'open' ? 1 : 0,
    getRegion(site) === HOME_REGION ? 1 : 0,
    site.lines,
  ]
  return sites.reduce<FactorySite | undefined>((best, site) => {
    if (!best) return site
    const [own, other] = [rank(site), rank(best)]
    const index = own.findIndex((value, i) => value !== other[i])
    return index >= 0 && (own[index] ?? 0) > (other[index] ?? 0) ? site : best
  }, undefined)
}

/**
 * What the whole factory gets out of something that differs by plant: an average, where
 * each line counts the same. Before the first line it is the one of the main plant.
 */
export function averageOverPlants(
  factory: FactoryState,
  read: (site: FactorySite) => number,
): number | null {
  const lines = factory.sites.reduce((sum, site) => sum + site.lines, 0)
  if (lines > 0) {
    return factory.sites.reduce(
      (sum, site) => (site.lines > 0 ? sum + (site.lines / lines) * read(site) : sum),
      0,
    )
  }
  const main = getMainSite(factory)
  return main ? read(main) : null
}

// Who does what ---------------------------------------------------------------

/** Someone who does a duty, and how well they do it there. */
export interface DutyHolder {
  person: KeyPerson
  skill: number
  /**
   * `job`: it is their job. `side`: they do it beside their own. `region`: they lead the
   * region. `away`: from the main plant.
   */
  how: 'job' | 'side' | 'region' | 'away'
}

const clampSkill = (skill: number): number => Math.min(MAX_SKILL, Math.max(MIN_SKILL, skill))

/** Plants that someone has to look after on top of their own work. */
const countUnled = (sites: readonly FactorySite[]): number =>
  sites.filter(({ lines, team }) => lines > 0 && !team.manager).length

/** Leaders take work off the main plant, so theirs do not count here. */
const fromAway = (factory: FactoryState, site: FactorySite, { person, skill }: DutyHolder): DutyHolder => {
  const plants = countUnled(factory.sites.filter((other) => !getSiteLeader(factory, other)))
  const main = getMainSite(factory)
  const distance = main && getRegion(main) !== getRegion(site) ? FAR_AWAY_SKILL : 1
  const share = AWAY_SKILL * distance * AWAY_STRETCH ** Math.max(0, plants - 1)
  return { person, skill: clampSkill(skill * share), how: 'away' }
}

const fromLeader = (factory: FactoryState, site: FactorySite): DutyHolder | null => {
  const person = getSiteLeader(factory, site)
  if (!person) return null
  const plants = countUnled(getRegionSites(factory, getRegion(site)))
  const share = LEADER_REACH * LEADER_STRETCH ** Math.max(0, plants - 1)
  return { person, skill: clampSkill(person.skill * share), how: 'region' }
}

/** The better one of two who could look after a plant. */
const pickBetter = (a: DutyHolder | null, b: DutyHolder | null): DutyHolder | null =>
  a && b ? (b.skill > a.skill ? b : a) : (a ?? b)

/** Who runs a plant. Null if no plant has a manager. */
export function getPlantLead(factory: FactoryState, site: FactorySite): DutyHolder | null {
  const { manager } = site.team
  if (manager) return { person: manager, skill: manager.skill, how: 'job' }
  const main = getMainSite(factory)?.team.manager
  const away = main ? fromAway(factory, site, { person: main, skill: main.skill, how: 'job' }) : null
  return pickBetter(fromLeader(factory, site), away)
}

const findPost = (duty: FactoryDuty): KeyPost | undefined =>
  onlyOn('job', KEY_POSTS).find(({ duties }) => duties.includes(duty))

type DutySource = (factory: FactoryState, site: FactorySite, duty: FactoryDuty) => DutyHolder | null

const fromJob: DutySource = (_factory, { team }, duty) => {
  const post = findPost(duty)
  const person = post && team.keyPeople[post.id]
  return person ? { person, skill: person.skill, how: 'job' } : null
}

const fromManager: DutySource = (factory, site) => {
  const { manager } = site.team
  if (!manager) return null
  const { sideJobMult } = getPlantModifiers(factory, site)
  return { person: manager, skill: clampSkill(manager.skill * SIDE_JOB_SKILL * sideJobMult), how: 'side' }
}

/** Only with the right perk: someone from the team, if they do it better than the manager would. */
const fromTeam: DutySource = (factory, site, duty) => {
  const { manager, keyPeople } = site.team
  if (!manager || !hasAbility(manager, 'helpingHands')) return null
  const [best] = Object.values(keyPeople).sort((a, b) => b.skill - a.skill)
  return pickBetter(best ? { person: best, skill: best.skill, how: 'side' } : null, fromManager(factory, site, duty))
}

const fromMainPlant: DutySource = (factory, site, duty) => {
  const main = getMainSite(factory)
  if (!main || main.id === site.id) return null
  const holder = fromJob(factory, main, duty) ?? fromManager(factory, main, duty)
  return holder && fromAway(factory, site, holder)
}

/** The leader of the region or the main plant, whoever does it better. */
const fromOutside: DutySource = (factory, site, duty) => {
  const leader = fromLeader(factory, site)
  const { sideJobMult } = getPlantModifiers(factory, site)
  const skill = leader && clampSkill(leader.skill * sideJobMult)
  return pickBetter(leader && skill !== null ? { ...leader, skill } : null, fromMainPlant(factory, site, duty))
}

/** The first one that has somebody counts. */
const DUTY_SOURCES: readonly DutySource[] = [fromJob, fromTeam, fromManager, fromOutside]

/** Who does a duty at a plant. Null if nobody does. */
export function getDutyHolder(
  factory: FactoryState,
  site: FactorySite,
  duty: FactoryDuty,
): DutyHolder | null {
  for (const source of DUTY_SOURCES) {
    const holder = source(factory, site, duty)
    if (holder) return holder
  }
  return null
}

/** Who does a duty for the whole company. Null if nobody does. */
export function getCompanyDutyHolder(factory: FactoryState, duty: FactoryDuty): DutyHolder | null {
  const post = findPost(duty)
  const person = post && factory.keyPeople[post.id]
  if (person) return { person, skill: person.skill, how: 'job' }
  const main = getMainSite(factory)
  return main ? fromManager(factory, main, duty) : null
}

/** How well a duty is done in the whole factory. Null if there is nobody at all. */
export function getDutySkill(factory: FactoryState, duty: FactoryDuty): number | null {
  if (findPost(duty)?.scope !== 'plant') return getCompanyDutyHolder(factory, duty)?.skill ?? null
  if (factory.sites.every((site) => !getDutyHolder(factory, site, duty))) return null
  return averageOverPlants(factory, (site) => getDutyHolder(factory, site, duty)?.skill ?? MIN_SKILL)
}
