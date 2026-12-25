import { BIG_ORDER_LOG, MAX_SKILL, MAX_STAFF_LEVEL, MIN_SKILL, SECTION_AREA } from '../../data/config'
import { INDUSTRIES, INDUSTRIES_BY_ID } from '../../data/industries'
import { KEY_POSTS, KEY_POSTS_BY_ID } from '../../data/keyPeople'
import { REGIONS, REGIONS_BY_ID } from '../../data/regions'
import { SITE_TIERS_BY_ID } from '../../data/sites'
import { SITE_UPGRADES_BY_ID } from '../../data/siteUpgrades'
import type {
  BigOrder,
  BigOrderResult,
  BigOrdersState,
  FactorySite,
  FactoryState,
  Fleet,
  FreightContract,
  KeyPerson,
  PlantTeam,
  RegionState,
  SiteTier,
  Talent,
  TalentsState,
} from '../../types/game'
import { createFactory } from '../factory'
import { cleanItems } from '../items'
import { MANAGER_SLOT } from '../keyPeople'
import { getUsualSpending, LEADER_ROLE } from '../regions'
import { readLine } from '../skillLines'
import { readTraits } from '../traits'
import { hydrateParts } from './desk'
import { hydrateMind, hydratePerks, hydratePotential, readPlan } from './people'
import type { RawRecord } from './raw'
import { complete, isRecord, toNumber, toRecord } from './raw'
import { hydrateFeats } from './staff'

/** The factories of a company and their people. */

/** Drops sites of an unknown size. A permit that is under way arrives as planned. */
export function hydrateFactory(saved: RawRecord): FactoryState {
  const fresh = createFactory(INDUSTRIES_BY_ID.get(String(saved.industryId)) ?? INDUSTRIES[0])
  const sites = (Array.isArray(saved.sites) ? saved.sites : []).flatMap((entry): FactorySite[] => {
    const { id, tierId, regionId, productId, status, permitTick, area, sections, lines, usedTo, building, upgrades, team } =
      toRecord(entry)
    const tier = SITE_TIERS_BY_ID.get(String(tierId))
    if (typeof id !== 'number' || !tier) return []
    if (status !== 'applied' && status !== 'permitted' && status !== 'building' && status !== 'open') return []
    return [
      {
        id,
        tierId: tier.id,
        ...(typeof regionId === 'string' && REGIONS_BY_ID.has(regionId) && { regionId }),
        ...(typeof productId === 'string' && { productId }),
        status,
        permitTick: toNumber(permitTick, 0, 0),
        ...hydrateSections(tier, status, permitTick, area, sections),
        lines: Math.floor(toNumber(lines, 0, 0)),
        // Nobody loses a plant that was built before its people mattered.
        usedTo: Math.floor(
          toNumber(usedTo, toNumber(lines, 0, 0) + (Array.isArray(building) ? building.length : 0), 0),
        ),
        building: (Array.isArray(building) ? building : []).filter(Number.isFinite),
        upgrades: [...new Set(Array.isArray(upgrades) ? upgrades : [])].filter(
          (upgrade): upgrade is string => SITE_UPGRADES_BY_ID.has(upgrade as string),
        ),
        team: hydrateTeam(team),
      },
    ]
  })
  return complete<FactoryState>({
    industryId: fresh.industryId,
    sites,
    keyPeople: hydrateKeyPeople(saved.keyPeople, KEY_POSTS.filter(({ scope }) => scope === 'company')),
    regions: hydrateRegions(saved.regions),
    loan: toNumber(saved.loan, fresh.loan, 0),
    mood: Math.min(1, toNumber(saved.mood, fresh.mood, 0)),
    cleanliness: Math.min(1, toNumber(saved.cleanliness, fresh.cleanliness, 0)),
    cleaners: Math.floor(toNumber(saved.cleaners, 0, 0)),
    leaving: toNumber(saved.leaving, 0, 0),
    freight: hydrateFreight(saved.freight),
    fleet: hydrateFleet(saved.fleet),
    pace: toNumber(saved.pace, fresh.pace, 0),
    bigOrders: hydrateBigOrders(saved.bigOrders, sites),
    talents: hydrateTalents(saved.talents),
  })
}

/** Before sections, a site was built in one piece. One that was under way still is. */
function hydrateSections(
  tier: SiteTier,
  status: FactorySite['status'],
  permitTick: unknown,
  area: unknown,
  sections: unknown,
): Pick<FactorySite, 'area' | 'sections'> {
  if (Array.isArray(sections)) {
    return {
      area: Math.min(tier.area, toNumber(area, 0, 0)),
      sections: sections.filter(Number.isFinite).slice(0, tier.area / SECTION_AREA),
    }
  }
  if (status !== 'building') return {}
  const readyTick = toNumber(permitTick, 0, 0)
  return { area: 0, sections: Array.from({ length: tier.area / SECTION_AREA }, () => readyTick) }
}

function hydrateRegions(raw: unknown): FactoryState['regions'] {
  const saved = toRecord(raw)
  return Object.fromEntries(
    REGIONS.filter(({ id }) => Object.hasOwn(saved, id)).map((region): [string, RegionState] => {
      const { id } = region
      const { leader, reviewTick, rngState, spending } = toRecord(saved[id])
      return [
        id,
        complete<RegionState>({
          leader: hydrateKeyPerson(leader, LEADER_ROLE),
          reviewTick: toNumber(reviewTick, 0, 0),
          rngState: typeof rngState === 'number' ? toNumber(rngState, 1, 0) >>> 0 : null,
          spending: Math.min(1, toNumber(spending, getUsualSpending(region), 0)),
        }),
      ]
    }),
  )
}

function hydrateTeam(raw: unknown): PlantTeam {
  const { manager, keyPeople } = toRecord(raw)
  return {
    manager: hydrateKeyPerson(manager, MANAGER_SLOT),
    keyPeople: hydrateKeyPeople(keyPeople, KEY_POSTS.filter(({ scope }) => scope === 'plant')),
  }
}

function hydrateFleet(raw: unknown): Fleet {
  const { trucks, limit } = toRecord(raw)
  return { trucks: toNumber(trucks, 0, 0), limit: Math.min(1, toNumber(limit, 0, 0)) }
}

/** Whoever is made for a job that is gone stays an ordinary worker. */
function hydrateTalents(raw: unknown): TalentsState {
  const { rngState, people } = toRecord(raw)
  return complete<TalentsState>({
    rngState: typeof rngState === 'number' ? toNumber(rngState, 1, 0) >>> 0 : null,
    people: (Array.isArray(people) ? people : []).flatMap((entry): Talent[] => {
      const { id, name, skill, salaryAnnual, slot, foundBy, potential } = toRecord(entry)
      if (typeof id !== 'string' || typeof name !== 'string' || typeof slot !== 'string') return []
      if (slot !== MANAGER_SLOT && !KEY_POSTS_BY_ID.has(slot)) return []
      return [
        complete<Talent>({
          id,
          // They follow from the id.
          traits: undefined,
          potential: hydratePotential(potential),
          name,
          skill: Math.min(MAX_SKILL, toNumber(skill, MIN_SKILL, MIN_SKILL)),
          salaryAnnual: toNumber(salaryAnnual, 0, 0),
          slot,
          foundBy: typeof foundBy === 'string' ? foundBy : '',
        }),
      ]
    }),
  })
}

/** Drops orders of plants that are gone. */
function hydrateBigOrders(raw: unknown, sites: readonly FactorySite[]): BigOrdersState {
  const { rngState, running, done } = toRecord(raw)
  const toText = (value: unknown) => (typeof value === 'string' ? value : '')
  return complete<BigOrdersState>({
    rngState: typeof rngState === 'number' ? toNumber(rngState, 1, 0) >>> 0 : null,
    running: (Array.isArray(running) ? running : []).flatMap((entry): BigOrder[] => {
      const { siteId, customer, managerName, amount, made, byShift, profitShare, dueTick, hasShift, shiftLeader } =
        toRecord(entry)
      const size = toNumber(amount, 0, 0)
      if (size === 0 || !sites.some(({ id }) => id === siteId)) return []
      const { id, name } = toRecord(shiftLeader)
      return [
        complete<BigOrder>({
          siteId: Number(siteId),
          customer: toText(customer),
          managerName: toText(managerName),
          amount: size,
          made: Math.min(size, toNumber(made, 0, 0)),
          byShift: Math.min(size, toNumber(byShift, 0, 0)),
          profitShare: toNumber(profitShare, 0),
          dueTick: toNumber(dueTick, 0, 0),
          hasShift: hasShift === true,
          shiftLeader: typeof id === 'string' && typeof name === 'string' ? { id, name } : null,
        }),
      ]
    }),
    done: (Array.isArray(done) ? done : []).slice(0, BIG_ORDER_LOG).map((entry) => {
      const { tick, siteId, customer, managerName, isInTime, profit, parts } = toRecord(entry)
      return complete<BigOrderResult>({
        tick: toNumber(tick, 0, 0),
        siteId: toNumber(siteId, 0, 0),
        customer: toText(customer),
        managerName: toText(managerName),
        isInTime: isInTime === true,
        profit: toNumber(profit, 0),
        parts: hydrateParts(parts),
      })
    }),
  })
}

function hydrateFreight(raw: unknown): FreightContract[] {
  return (Array.isArray(raw) ? raw : []).flatMap((entry): FreightContract[] => {
    const { trucks, rate, endTick } = toRecord(entry)
    const count = Math.floor(toNumber(trucks, 0, 0))
    if (count === 0) return []
    return [{ trucks: count, rate: toNumber(rate, 1, 0), endTick: toNumber(endTick, 0, 0) }]
  })
}

/** Drops people whose job no longer exists. */
export function hydrateKeyPeople(
  raw: unknown,
  posts: readonly { id: string }[],
): Record<string, KeyPerson> {
  const saved = toRecord(raw)
  const keyPeople: Record<string, KeyPerson> = {}
  for (const { id } of posts) {
    const person = Object.hasOwn(saved, id) ? hydrateKeyPerson(saved[id], id) : null
    if (person) keyPeople[id] = person
  }
  return keyPeople
}

/** People from before skill trees start at level 1. */
export function hydrateKeyPerson(raw: unknown, role: string): KeyPerson | null {
  const { id, name, traits, potential, skill, salaryAnnual, level, xp, perks, line, skillPlan, mind, items, feats } = toRecord(raw)
  if (typeof id !== 'string' || typeof name !== 'string') return null
  const reached = Math.min(MAX_STAFF_LEVEL, Math.floor(toNumber(level, 1, 1)))
  return {
    id,
    name,
    skill: Math.min(MAX_SKILL, toNumber(skill, MIN_SKILL, MIN_SKILL)),
    salaryAnnual: toNumber(salaryAnnual, 0, 0),
    role,
    level: reached,
    xp: toNumber(xp, 0, 0),
    traits: readTraits(traits, { id, role }),
    potential: hydratePotential(potential),
    ...cleanItems(items, hydratePerks(perks), role, reached),
    feats: hydrateFeats(feats),
    line: readLine(line),
    skillPlan: readPlan(skillPlan, { role, line: readLine(line) }),
    ...(isRecord(mind) && { mind: hydrateMind(mind) }),
  }
}
