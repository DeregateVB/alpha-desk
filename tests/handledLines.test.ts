import { afterEach, expect, test } from 'vitest'
import { LEAST_GUIDANCE } from '../src/data/config'
import { getKeyCandidates } from '../src/engine/candidates'
import { getMainCompany, getPlantLeadership } from '../src/engine/factory'
import { getGuidance, getHandledLines, getNewPlantGuidance, getOverloadWork } from '../src/engine/handledLines'
import { createKeyPerson } from '../src/engine/keyPeople'
import { HOME_REGION, LED_REGIONS, setLeader } from '../src/engine/regions'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import type { FactorySite, FactoryState, KeyPerson } from '../src/types/game'
import { withCompany } from './helpers'

afterEach(() => setSwitchedOff([]))

const [profile] = getKeyCandidates(createInitialState(1), 'manager')
if (!profile) throw new Error('Nobody to hire')

/** Someone with this level and skill. */
const createPerson = (id: string, level: number, skill = 50): KeyPerson => ({
  ...createKeyPerson({ ...profile, id, skill, traits: [] }, 'manager'),
  level,
})

const createSite = (id: number, lines: number, manager: KeyPerson | null, regionId?: string): FactorySite => ({
  id,
  tierId: 'plant',
  regionId,
  status: 'open',
  permitTick: 0,
  lines,
  building: [],
  upgrades: [],
  team: { manager, keyPeople: {} },
})

function createFactory(...sites: FactorySite[]): FactoryState {
  const main = getMainCompany(withCompany())
  if (!main) throw new Error('No company')
  return { ...main.factory, sites }
}

/** Lines that one plant alone runs well. */
const handles = (level: number, skill?: number): number => {
  const site = createSite(1, 5, createPerson('a', level, skill))
  return getHandledLines(createFactory(site), site)
}

test('experience decides most, skill helps, and it never stops', () => {
  const levels = [1, 10, 20, 30, 40, 50, 70, 99].map((level) => handles(level))
  for (const [i, lines] of levels.entries()) if (i > 0) expect(lines).toBeGreaterThan(levels[i - 1] ?? 0)
  expect(handles(30, 90)).toBeGreaterThan(handles(30, 20))
  expect(handles(50, 20)).toBeGreaterThan(handles(10, 99))
})

test('people get less done with more lines than their manager runs well', () => {
  const work = (lines: number) => {
    const site = createSite(1, lines, createPerson('a', 20))
    return getPlantLeadership(createFactory(site), site)
  }
  const handled = Math.floor(handles(20))
  expect(work(handled)).toBe(work(1))
  expect(work(handled * 2)).toBeLessThan(work(handled) * 0.6)
  setSwitchedOff(['feature:handledLines'])
  expect(work(handled * 2)).toBe(work(handled))
})

test('a new plant never makes the older ones worse, and one too many gets little help', () => {
  const sites = [1, 2, 3, 4].map((id) => createSite(id, 20, createPerson(`p${id}`, 10)))
  const factory = createFactory(...sites)
  const [first, second] = sites as [FactorySite, FactorySite]
  expect(getGuidance(factory, first)).toBe(1)
  expect(getGuidance(factory, second)).toBe(getGuidance(createFactory(first, second), second))
  expect(getGuidance(factory, sites[3] as FactorySite)).toBe(LEAST_GUIDANCE)
  expect(getNewPlantGuidance(factory, HOME_REGION)).toBe(LEAST_GUIDANCE)
})

test('a leader guides the plants of their region, so the main plant has more time', () => {
  const [region] = LED_REGIONS
  if (!region) throw new Error('No region')
  const home = [1, 2].map((id) => createSite(id, 20, createPerson(`p${id}`, 10)))
  const away = createSite(3, 20, createPerson('p3', 10), region.id)
  const factory = createFactory(...home, away)
  expect(getGuidance(factory, away)).toBe(LEAST_GUIDANCE)
  expect(getGuidance(setLeader(factory, region, createPerson('leader', 1)), away)).toBe(1)
})

test('a plant from an older save runs as well as before', () => {
  const state = withCompany()
  const main = getMainCompany(state)
  if (!main) throw new Error('No company')
  const site = createSite(1, 60, createPerson('a', 3))
  const factory = { ...main.factory, sites: [site] }
  const old = { ...state, companies: { ...state.companies, [main.id]: { ...main.company, factory } } }
  const loaded = getMainCompany(migrateSave(JSON.parse(JSON.stringify(old))) ?? state)?.factory
  const [kept] = loaded?.sites ?? []
  if (!loaded || !kept) throw new Error('No plant')
  expect(getOverloadWork(loaded, kept)).toBe(1)
  // Only what it had then. More lines count like everywhere else.
  expect(getOverloadWork(loaded, kept, 90)).toBeLessThan(1)
})
