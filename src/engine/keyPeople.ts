import {
  KEY_RESET_COST_YEARS,
  KEY_SKILL_GAIN_PER_LEVEL,
  KEY_XP_PER_DAY,
  MANAGER_HIRE_COST,
  MAX_STAFF_LEVEL,
} from '../data/config'
import { KEY_POSTS_BY_ID } from '../data/keyPeople'
import { REGION_LEADERSHIP } from '../data/skillCurves'
import type {
  FactoryManager,
  FactoryModifiers,
  FactorySite,
  FactoryState,
  KeyPerson,
  PlantTeam,
  SkillBranch,
  StaffPotential,
} from '../types/game'
import { getPerks, getPersonModifiers } from './person'
import { readCurve } from './decision'
import { getBornPotential, getTalentSpeed, growSkill } from './potential'
import { averageOverPlants, getMainSite } from './plants'
import { getRegion, getRegionState, getSiteLeader, getSlotRegion, getLeaderSlot, setLeader } from './regions'
import { findOutLine } from './skillLines'
import { getUsualPlan, followPlan, getPointsIn } from './skillTree'
import { stackModifiers, stackMults } from './stacking'
import { getRaise, getSkillGain, getXpToNextLevel } from './experience'
import { getBornTraits, getTraitPriceMult } from './traits'

/** The people who run a factory: how they learn, and what their skill trees do for it. */

/** The slot and the skill tree of the factory manager. Everyone else has the id of their job. */
export const MANAGER_SLOT = 'manager'

/** How far they can grow. Whoever offers people keeps what was fixed before. */
export const getKeyPotential = (profile: Pick<FactoryManager, 'id' | 'skill' | 'potential'>): StaffPotential | null =>
  profile.potential === undefined ? getBornPotential(profile) : profile.potential

/** Someone who was just hired. `role` names their skill tree. */
export const createKeyPerson = (profile: FactoryManager, role: string): KeyPerson => ({
  id: profile.id,
  name: profile.name,
  skill: profile.skill,
  salaryAnnual: profile.salaryAnnual,
  role,
  traits: getBornTraits({ ...profile, role }),
  potential: getKeyPotential(profile),
  level: 1,
  xp: 0,
  perks: [],
  items: [],
  feats: {},
  skillPlan: getUsualPlan({ role, line: null }),
  line: null,
})

/** One job that somebody has. `siteId` is null for a job that serves the whole company. */
export interface Seat {
  slot: string
  siteId: number | null
  person: KeyPerson
}

const getTeamPeople = ({ manager, keyPeople }: PlantTeam): KeyPerson[] =>
  manager ? [manager, ...Object.values(keyPeople)] : Object.values(keyPeople)

/** Everyone with a job, plant by plant, then those for the whole company, then the leaders of regions. */
export const getSeats = ({ sites, keyPeople, regions }: FactoryState): Seat[] => [
  ...sites.flatMap(({ id: siteId, team }): Seat[] => [
    ...(team.manager ? [{ slot: MANAGER_SLOT, siteId, person: team.manager }] : []),
    ...Object.entries(team.keyPeople).map(([slot, person]) => ({ slot, siteId, person })),
  ]),
  ...Object.entries(keyPeople).map(([slot, person]) => ({ slot, siteId: null, person })),
  ...Object.entries(regions).flatMap(([id, { leader }]): Seat[] =>
    leader ? [{ slot: getLeaderSlot({ id }), siteId: null, person: leader }] : [],
  ),
]

export const getKeyPeople = (factory: FactoryState): KeyPerson[] =>
  getSeats(factory).map(({ person }) => person)

export const isPlantSlot = (slot: string): boolean =>
  slot === MANAGER_SLOT || KEY_POSTS_BY_ID.get(slot)?.scope === 'plant'

/** The plant that a job is at: the main one if none is named. Undefined if there is no such plant. */
export const findSeatSite = (factory: FactoryState, siteId?: number): FactorySite | undefined =>
  siteId === undefined ? getMainSite(factory) : factory.sites.find(({ id }) => id === siteId)

/** Who has a job. `siteId` only matters for jobs at a plant. */
export function getKeyPersonIn(
  factory: FactoryState,
  slot: string,
  siteId?: number,
): KeyPerson | undefined {
  const region = getSlotRegion(slot)
  if (region) return getRegionState(factory, region)?.leader ?? undefined
  const team = isPlantSlot(slot) ? findSeatSite(factory, siteId)?.team : { ...factory, manager: null }
  if (slot === MANAGER_SLOT) return team?.manager ?? undefined
  return team && Object.hasOwn(team.keyPeople, slot) ? team.keyPeople[slot] : undefined
}

/** Gives a job to someone, or to nobody. The same factory if there is no such plant. */
export function setKeyPerson(
  factory: FactoryState,
  slot: string,
  siteId: number | undefined,
  person: KeyPerson | null,
): FactoryState {
  const region = getSlotRegion(slot)
  if (region) return setLeader(factory, region, person)
  const fill = (people: PlantTeam['keyPeople']): PlantTeam['keyPeople'] => {
    const { [slot]: _before, ...others } = people
    return person ? { ...people, [slot]: person } : others
  }
  if (!isPlantSlot(slot)) return { ...factory, keyPeople: fill(factory.keyPeople) }
  const site = findSeatSite(factory, siteId)
  if (!site) return factory
  const { team } = site
  const changed =
    slot === MANAGER_SLOT ? { ...team, manager: person } : { ...team, keyPeople: fill(team.keyPeople) }
  return {
    ...factory,
    sites: factory.sites.map((other) => (other === site ? { ...site, team: changed } : other)),
  }
}

/** Changes whoever has a job. The same factory if nobody has it. */
export function changeKeyPerson(
  factory: FactoryState,
  slot: string,
  change: (person: KeyPerson) => KeyPerson,
  siteId?: number,
): FactoryState {
  const person = getKeyPersonIn(factory, slot, siteId)
  return person ? setKeyPerson(factory, slot, siteId, change(person)) : factory
}

// Bonuses ---------------------------------------------------------------------

const BASE_FACTORY_MODIFIERS: Readonly<FactoryModifiers> = {
  workMult: 1,
  lineOutputMult: 1,
  lineUpkeepMult: 1,
  siteUpkeepMult: 1,
  growthMult: 1,
  wordOfMouthMult: 1,
  buildTimeMult: 1,
  sideJobMult: 1,
  keySalaryMult: 1,
  workerWageMult: 1,
  hireCostMult: 1,
  trainedHiresMult: 1,
  coursePriceMult: 1,
  trainedOutputMult: 1,
  freightNeedMult: 1,
  researchPriceMult: 1,
  catchUpPriceMult: 1,
}

const getParts = (people: readonly KeyPerson[]): Partial<FactoryModifiers>[] =>
  people.flatMap((person) =>
    getPerks(person).flatMap(({ factoryModifiers }) => factoryModifiers ?? []),
  )

const KEYS = Object.keys(BASE_FACTORY_MODIFIERS) as (keyof FactoryModifiers)[]

type Known = { total?: Readonly<FactoryModifiers>; plants: Map<number, Readonly<FactoryModifiers>> }

/** Asked many times a day, and a factory is replaced when it changes, never edited. */
const known = new WeakMap<FactoryState, Known>()

function remember(factory: FactoryState): Known {
  const before = known.get(factory)
  if (before) return before
  const fresh: Known = { plants: new Map() }
  known.set(factory, fresh)
  return fresh
}

/** What a plant gets from its own team, its region, and the people who serve the whole company. */
export function getPlantModifiers(
  factory: FactoryState,
  site: FactorySite,
): Readonly<FactoryModifiers> {
  const { plants } = remember(factory)
  const before = plants.get(site.id)
  if (before) return before
  const leader = getSiteLeader(factory, site)
  const people = [...Object.values(factory.keyPeople), ...getTeamPeople(site.team), ...(leader ? [leader] : [])]
  const parts = [
    ...getParts(people),
    getRegion(site).modifiers,
    leader ? { workMult: readCurve(REGION_LEADERSHIP, leader.skill) } : {},
  ]
  const result = stackModifiers(BASE_FACTORY_MODIFIERS, parts)
  plants.set(site.id, result)
  return result
}

/**
 * The only place where the bonuses of a factory are combined. What a team has learned
 * counts for its own plant, so this is an average over all lines. No factory, no bonuses.
 */
export function getFactoryModifiers(factory: FactoryState | undefined): Readonly<FactoryModifiers> {
  if (!factory) return BASE_FACTORY_MODIFIERS
  const memory = remember(factory)
  if (memory.total) return memory.total
  const result = { ...stackModifiers(BASE_FACTORY_MODIFIERS, getParts(Object.values(factory.keyPeople))) }
  for (const key of KEYS) {
    result[key] = averageOverPlants(factory, (site) => getPlantModifiers(factory, site)[key]) ?? result[key]
  }
  memory.total = result
  return result
}

/** The wage with what the person has learned, but without what others do to it. */
export const getKeySalary = (person: KeyPerson): number =>
  person.salaryAnnual * stackMults(getPerks(person).map(({ modifiers }) => modifiers.salaryMult ?? 1))

/** The wage of someone who may be hired, with what they were born with. */
export const getStartingSalary = (profile: FactoryManager, role: string): number =>
  getKeySalary(createKeyPerson(profile, role))

/** What it costs to hire someone for a job in a factory or a subsidiary. */
export const getKeyHireCost = (profile: FactoryManager, role: string): number =>
  profile.salaryAnnual * MANAGER_HIRE_COST * getTraitPriceMult({ id: profile.id, traits: getBornTraits({ ...profile, role }) })

// Learning --------------------------------------------------------------------

/** XP for one market day at work. */
export const getKeyXp = (person: KeyPerson): number => KEY_XP_PER_DAY * getPersonModifiers(person).xpMult

/** One day at work, or a share of it. A level brings skill, a point for the tree and a higher wage. */
export function learnForADay(person: KeyPerson, share = 1): KeyPerson {
  if (person.level >= MAX_STAFF_LEVEL) return followPlan(findOutLine(person))
  const xp = person.xp + getKeyXp(person) * share
  const needed = getXpToNextLevel(person.level)
  if (xp < needed) return followPlan(findOutLine({ ...person, xp }))
  const next = {
    ...person,
    xp: xp - needed,
    level: person.level + 1,
    skill: growSkill(person, person.skill, getTalentSpeed(person) * getSkillGain(KEY_SKILL_GAIN_PER_LEVEL, person.level)),
    salaryAnnual: person.salaryAnnual * getRaise(person.level),
  }
  return followPlan(findOutLine(next))
}

const teach = (people: PlantTeam['keyPeople'], share: number): PlantTeam['keyPeople'] =>
  Object.fromEntries(Object.entries(people).map(([slot, person]) => [slot, learnForADay(person, share)]))

/** Leaders learn while there are lines in their region. */
const teachLeaders = ({ regions, sites }: FactoryState, share: number): FactoryState['regions'] =>
  Object.fromEntries(
    Object.entries(regions).map(([id, region]) => {
      const isBusy = sites.some((site) => site.lines > 0 && getRegion(site).id === id)
      return [id, region.leader && isBusy ? { ...region, leader: learnForADay(region.leader, share) } : region]
    }),
  )

/** People at a plant without lines have nothing to learn from. */
export const gainExperience = (factory: FactoryState, share = 1): FactoryState => ({
  ...factory,
  regions: teachLeaders(factory, share),
  keyPeople: teach(factory.keyPeople, share),
  sites: factory.sites.map((site) => {
    if (site.lines === 0) return site
    const { manager, keyPeople } = site.team
    return { ...site, team: { manager: manager && learnForADay(manager, share), keyPeople: teach(keyPeople, share) } }
  }),
})

/** Expensive on purpose. Counts the plain wage, so that no perk makes it cheaper. */
export const getKeyResetCost = (person: KeyPerson, branch: SkillBranch): number =>
  getPointsIn(person, branch) * KEY_RESET_COST_YEARS * person.salaryAnnual
