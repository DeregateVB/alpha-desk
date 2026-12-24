import { asPerson } from '../balance/grades'
import { expect, test } from 'vitest'
import { createTestFactory } from '../balance/setups'
import { KEY_GRADES, KEY_POSTS } from '../src/data/keyPeople'
import { CEO_GRADES, MANAGEMENT_POSTS } from '../src/data/management'
import { LEADER_GRADES } from '../src/data/regions'
import { SKILL_LINES } from '../src/data/skillLines'
import { TRAITS } from '../src/data/traits'
import { getKeyStatsView, getManagerStatsView } from '../src/engine/companyStats'
import { getMainCompany } from '../src/engine/factory'
import { knowEveryone } from '../src/engine/insight'
import { getPossibleItems } from '../src/engine/items'
import { createKeyPerson, MANAGER_SLOT, setKeyPerson } from '../src/engine/keyPeople'
import { createManagement } from '../src/engine/management'
import { createTeam } from '../src/engine/plants'
import { getLeaderSlot, LEADER_ROLE, LED_REGIONS } from '../src/engine/regions'
import { getSkillTree } from '../src/engine/skillTree'
import type { StatsView } from '../src/engine/stats'
import { getPersonWork } from '../src/engine/teamWorth'
import { createWorkers } from '../src/engine/workforce'
import { runDays } from './helpers'
import type { CompanyState, FactoryState, GameState, KeyPerson } from '../src/types/game'

const start = runDays(createTestFactory(5, {
  industryId: 'car-parts', lines: 20, tierId: 'hall', managerId: 'manager-ines', budget: 50_000,
}), 200)
const MAIN = getMainCompany(start)!.id
const SUBSIDIARY = Object.keys(start.companies).find((id) => id !== MAIN)!
const LEADER_SLOT = getLeaderSlot(LED_REGIONS[0]!)

const change = (state: GameState, id: string, part: Partial<CompanyState>): GameState => ({
  ...state,
  companies: { ...state.companies, [id]: { ...state.companies[id]!, ...part } },
})

/** A second plant in another region, and everybody to look at at work. */
function build(): GameState {
  const { company, factory } = getMainCompany(start)!
  const [site] = factory.sites
  const away = { ...site!, id: 99, regionId: LED_REGIONS[0]!.id, lines: 5, team: createTeam() }
  let next: FactoryState = { ...factory, sites: [...factory.sites, away] }
  for (const { id } of KEY_POSTS) next = setKeyPerson(next, id, undefined, createKeyPerson(asPerson(KEY_GRADES[id]![2]!), id))
  next = setKeyPerson(next, LEADER_SLOT, undefined, createKeyPerson(asPerson(LEADER_GRADES[0]!), LEADER_ROLE))
  const state = change(start, MAIN, { factory: next, workers: company.workers ?? createWorkers(200) })
  const management = createManagement(SUBSIDIARY, state.companies[SUBSIDIARY]!.leader, 0, 7)
  const team = Object.fromEntries(
    MANAGEMENT_POSTS.map(({ id }) => [id, createKeyPerson({ ...asPerson(CEO_GRADES[3]!), id: `test-${id}` }, id)]),
  )
  return knowEveryone(change(state, SUBSIDIARY, { ownerId: MAIN, management: { ...management, team } }))
}
const full = build()

/** Every job: what it is called, how to change who has it, and how to read their page. */
interface Job {
  role: string
  set: (part: Partial<KeyPerson>) => GameState
  read: (state: GameState) => StatsView | null
}

const inFactory = (slot: string, role = slot): Job => ({
  role,
  set: (part) => {
    const { factory } = getMainCompany(full)!
    const { team } = factory.sites[0]!
    const person = slot === MANAGER_SLOT ? team.manager
      : slot === LEADER_SLOT ? factory.regions[LED_REGIONS[0]!.id]!.leader
      : (team.keyPeople[slot] ?? factory.keyPeople[slot])
    const plain = { ...person!, traits: [], perks: [] }
    return knowEveryone(change(full, MAIN, { factory: setKeyPerson(factory, slot, undefined, { ...plain, ...part }) }))
  },
  read: (state) => getKeyStatsView(state, slot),
})

const inSubsidiary = (postId: string | null): Job => ({
  role: postId ?? 'ceo',
  set: (part) => {
    const management = full.companies[SUBSIDIARY]!.management!
    const edit = (person: KeyPerson) => ({ ...person, traits: [], perks: [], ...part })
    const next = postId === null
      ? { ...management, ceo: edit(management.ceo) }
      : { ...management, team: { ...management.team, [postId]: edit(management.team[postId]!) } }
    return knowEveryone(change(full, SUBSIDIARY, { management: next }))
  },
  read: (state) => getManagerStatsView(state, SUBSIDIARY, postId),
})

const JOBS: Job[] = [
  inFactory(MANAGER_SLOT),
  ...KEY_POSTS.map(({ id }) => inFactory(id)),
  inFactory(LEADER_SLOT, LEADER_ROLE),
  inSubsidiary(null),
  ...MANAGEMENT_POSTS.map(({ id }) => inSubsidiary(id)),
]

test.each(JOBS)('every skill, item and perk of $role changes a stat and is named as its source', ({ role, set, read }) => {
  const isFor = (roles: readonly string[] | undefined) => !roles || roles.includes(role)
  const learned = [
    ...getSkillTree(role).branches.flatMap(({ steps }) => steps),
    ...SKILL_LINES.filter(({ roles }) => isFor(roles)).flatMap(({ steps }) => steps),
    ...getPossibleItems(role),
  ].map(({ id, name }) => ({ name, part: { perks: [id] } }))
  const born = TRAITS.filter(({ roles }) => isFor(roles)).map(({ id, name }) => ({ name, part: { traits: [id] } }))
  const silent = [...learned, ...born].filter(({ part, name }) =>
    !read(set(part))!.stats.some(({ sources }) => sources.some(({ label }) => label === name)))
  expect(silent.map(({ name }) => name)).toEqual([])
})

test.each(JOBS)('for $role, the start and all sources add up to the value', ({ role, set, read }) => {
  const perks = getSkillTree(role).branches.flatMap(({ steps }) => steps.slice(0, 2)).map(({ id }) => id)
  const { stats } = read(set({ perks }))!
  expect(stats.length).toBeGreaterThan(3)
  for (const { value, start: first, sources, id } of stats) {
    const sum = first + sources.reduce((total, { change: part }) => total + part, 0)
    expect(Math.abs(sum - value), id).toBeLessThanOrEqual(1e-6 * Math.max(1, Math.abs(value)))
  }
})

test('what somebody is worth is the same as on their card', () => {
  for (const slot of ['floor', 'logistics', MANAGER_SLOT]) {
    const worth = getKeyStatsView(full, slot)!.stats.find(({ id }) => id === 'worth')
    expect(worth?.value ?? 0, slot).toBeCloseTo(getPersonWork(full, slot)!.worthAnnual, 2)
  }
})

test('a perk that is still hidden changes nothing on the page', () => {
  const secrets = TRAITS.filter(({ isSecret, roles }) => isSecret && (!roles || (roles as readonly string[]).includes('floor')))
  expect(secrets.length).toBeGreaterThan(0)
  const [, floor] = JOBS
  const asStranger = (state: GameState): GameState => ({ ...state, insight: { ...state.insight, days: {} } })
  const plain = floor!.read(asStranger(floor!.set({})))
  for (const { id } of secrets) expect(floor!.read(asStranger(floor!.set({ traits: [id] })))).toEqual(plain)
})
