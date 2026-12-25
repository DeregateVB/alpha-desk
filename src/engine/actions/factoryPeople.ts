import { LEADER_SPENDING, MIN_SKILL } from '../../data/config'
import { KEY_POSTS_BY_ID } from '../../data/keyPeople'
import { REGIONS_BY_ID } from '../../data/regions'
import { WISHES_BY_ID } from '../../data/wishes'
import type { GameState, RegionState, SkillPlan } from '../../types/game'
import { getApplicants } from '../candidates'
import { DEPARTMENTS } from '../departments'
import { getMainCompany } from '../factory'
import {
  changeKeyPerson,
  createKeyPerson,
  findSeatSite,
  getKeyHireCost,
  getKeyPeople,
  getKeyPersonIn,
  getKeyResetCost,
  isPlantSlot,
  MANAGER_SLOT,
  setKeyPerson,
} from '../keyPeople'
import { askFor, createMind } from '../minds'
import { getPlantLead, getPlantName, hasManager } from '../plants'
import { createRegionState, getRegionSites, getRegionState, getSlotRegion, getSlotRole } from '../regions'
import {
  cleanPlan,
  findBranch,
  followPlan,
  forgetBranch,
  getFirstPlan,
  getNextSteps,
  getPointsIn,
  learnNext,
} from '../skillTree'
import type { ActionResult } from './shared'
import { changeFactory, changeMain, fail, NO_COMPANY, startFactory } from './shared'

/** The people who run the factory: hiring, learning and what they may spend. */

/**
 * People in the factory. `slot` is a job, or `MANAGER_SLOT`. `siteId` is the plant, for jobs
 * that every plant has, and the main plant if it is missing.
 */

/** Hires a manager, who takes the place of the one before, and does every job that is vacant. */
export function hireManager(state: GameState, managerId: string, siteId?: number): ActionResult {
  const hired = employ(state, MANAGER_SLOT, managerId, siteId)
  if (!hired.ok) return hired
  return changeMain(hired.state, (company) => {
    const departments = { ...company.departments }
    for (const { id } of DEPARTMENTS) departments[id] ??= { skill: MIN_SKILL, budgetAnnual: 0, fund: 0 }
    return { ...company, departments }
  })
}

/** Gives a job to someone, who takes the place of whoever had it. Leaders of regions too. */
export function hireKeyPerson(
  state: GameState,
  postId: string,
  personId: string,
  siteId?: number,
): ActionResult {
  const main = getMainCompany(state)
  const region = getSlotRegion(postId)
  if (main && region) {
    return getRegionSites(main.factory, region).some(({ status }) => status === 'open')
      ? employ(state, postId, personId)
      : fail(`Build a plant in the ${region.name} first.`)
  }
  const post = KEY_POSTS_BY_ID.get(postId)
  if (!main || !post) return fail('Unknown job.')
  const site = findSeatSite(main.factory, siteId)
  const isLed = site && post.scope === 'plant' ? getPlantLead(main.factory, site) : hasManager(main.factory)
  if (!isLed) return fail('Hire a factory manager first.')
  return employ(state, postId, personId, siteId)
}

function employ(state: GameState, slot: string, personId: string, siteId?: number): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  if (isPlantSlot(slot) && findSeatSite(main.factory, siteId)?.status !== 'open') {
    return fail('Build the plant first.')
  }
  const colleague = getKeyPeople(main.factory).find(({ id }) => id === personId)
  if (colleague) return fail(`${colleague.name} already works here.`)
  const person = getApplicants(state, slot, siteId).find(({ id }) => id === personId)
  if (!person) return fail('Unknown candidate.')
  const role = getSlotRole(slot)
  const cost = getKeyHireCost(person, role)
  return startFactory(state, slot === MANAGER_SLOT ? 'manager' : null, cost, (factory) =>
    setKeyPerson(factory, slot, siteId, {
      ...createKeyPerson(person, role),
      skillPlan: getFirstPlan(state, role),
    }),
  )
}

/** Asks the leader of a region for something. They listen as far as they trust the player. */
export function setLeaderWish(state: GameState, regionId: string, wishId: string | null): ActionResult {
  if (wishId !== null && !WISHES_BY_ID.has(wishId)) return fail('Unknown wish.')
  return changeRegion(state, regionId, (region) => {
    const { leader } = region
    if (!leader) return 'Nobody leads this region.'
    const mind = leader.mind ?? createMind()
    return mind.wishId === wishId ? region : { ...region, leader: { ...leader, mind: askFor(mind, wishId) } }
  })
}

/** How much of the company's cash a leader may spend on lines at once. */
export const setLeaderSpending = (state: GameState, regionId: string, share: number): ActionResult =>
  LEADER_SPENDING.includes(share)
    ? changeRegion(state, regionId, (region) => ({ ...region, spending: share }))
    : fail('Pick one of the shares.')

function changeRegion(
  state: GameState,
  regionId: string,
  change: (region: RegionState) => RegionState | string,
): ActionResult {
  const region = REGIONS_BY_ID.get(regionId)
  if (!region) return fail('Unknown region.')
  return changeFactory(state, 0, (factory) => {
    const changed = change(getRegionState(factory, region) ?? createRegionState(region))
    return typeof changed === 'string'
      ? changed
      : { ...factory, regions: { ...factory.regions, [region.id]: changed } }
  })
}

/** From then on the factory manager does the job on the side again. A region goes on without a leader. */
export function dismissKeyPerson(state: GameState, slot: string, siteId?: number): ActionResult {
  return changeFactory(state, 0, (factory) =>
    slot !== MANAGER_SLOT && getKeyPersonIn(factory, slot, siteId)
      ? setKeyPerson(factory, slot, siteId, null)
      : 'Nobody has this job.',
  )
}

/** Sends someone to do the same job at another plant. Whoever has it there comes back in exchange. */
export function moveKeyPerson(
  state: GameState,
  slot: string,
  fromId: number,
  toId: number,
): ActionResult {
  return changeFactory(state, 0, (factory) => {
    const person = getKeyPersonIn(factory, slot, fromId)
    if (!person || !isPlantSlot(slot)) return 'Nobody has this job.'
    const target = findSeatSite(factory, toId)
    if (!target || fromId === toId) return 'Pick another plant.'
    if (target.status !== 'open') return `${getPlantName(target)} is not built yet.`
    const other = getKeyPersonIn(factory, slot, toId) ?? null
    return setKeyPerson(setKeyPerson(factory, slot, fromId, other), slot, toId, person)
  })
}

/** Learns the next step of a branch. */
export function learnKeySkill(
  state: GameState,
  slot: string,
  branchId: string,
  siteId?: number,
  stepId?: string,
): ActionResult {
  return changeFactory(state, 0, (factory) => {
    const person = getKeyPersonIn(factory, slot, siteId)
    const branch = person && findBranch(person, branchId)
    if (!person || !branch) return 'Unknown person or branch.'
    if (getNextSteps(person, branch).length === 0) return `${person.name} has learned all of ${branch.name}.`
    const learned = learnNext(person, branch, stepId)
    return learned
      ? changeKeyPerson(factory, slot, () => learned, siteId)
      : `${person.name} needs more skill points.`
  })
}

/** Gives the points of a branch back, paid by the company. Switches the plan off, as for staff. */
export function resetKeySkillBranch(
  state: GameState,
  slot: string,
  branchId: string,
  siteId?: number,
): ActionResult {
  const main = getMainCompany(state)
  const person = main && getKeyPersonIn(main.factory, slot, siteId)
  const branch = person && findBranch(person, branchId)
  if (!person || !branch) return fail('Unknown person or branch.')
  if (getPointsIn(person, branch) === 0) return fail(`${person.name} has not learned any of ${branch.name}.`)
  return changeFactory(state, getKeyResetCost(person, branch), (factory) =>
    changeKeyPerson(factory, slot, (who) => ({ ...forgetBranch(who, branch), skillPlan: [] }), siteId),
  )
}

/** Lets a key person spend skill points on their own. An empty plan stops it. */
export function setKeySkillPlan(
  state: GameState,
  slot: string,
  plan: SkillPlan,
  siteId?: number,
): ActionResult {
  return changeFactory(state, 0, (factory) =>
    changeKeyPerson(
      factory,
      slot,
      (person) => followPlan({ ...person, skillPlan: cleanPlan(plan, person) }),
      siteId,
    ),
  )
}
