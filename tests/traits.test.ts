import { hireModel } from '../balance/grades'
import { expect, test } from 'vitest'
import { INSIGHT_FULL_DAYS, TICKS_PER_DAY, VISITOR_STAY_DAYS } from '../src/data/config'
import { KEY_POSTS } from '../src/data/keyPeople'
import { MANAGEMENT_POSTS } from '../src/data/management'
import { ROLES } from '../src/data/roles'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { TRAIT_COUNT_CHANCES, TRAIT_RARITIES, TRAITS, TRAITS_BY_ID } from '../src/data/traits'
import { createTestFactory } from '../balance/setups'
import { hireKeyPerson } from '../balance/grades'
import { getVisitor } from '../src/engine/candidates'
import { getMainCompany } from '../src/engine/factory'
import {
  changeKeyPerson,
  getFactoryModifiers,
  getKeyPersonIn,
  MANAGER_SLOT,
} from '../src/engine/keyPeople'
import { getPersonModifiers, getSalary } from '../src/engine/person'
import { LEADER_ROLE } from '../src/engine/regions'
import { updateRecruits } from '../src/engine/recruits'
import { migrateSave } from '../src/engine/save'
import { getStaffTabView } from '../src/engine/selectors'
import { forgetBranch, getSkillTree } from '../src/engine/skillTree'
import { createInitialState } from '../src/engine/state'
import { drawTraits, getBornTraits, findStarTrait, getPossibleTraits, getShowDay, getTraitPriceMult } from '../src/engine/traits'
import type { GameState, StaffMember, TraitRarity } from '../src/types/game'
import saveV4 from './save-v4.json'

const reload = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))
const hired = (traits: string[]): GameState => {
  const result = hireModel(createInitialState(1), 'trader-mina-park')
  if (!result.ok) throw new Error(result.error)
  return { ...result.state, staff: result.state.staff.map((member) => ({ ...member, traits })) }
}
const first = (state: GameState | null): StaffMember => {
  const member = state?.staff[0]
  if (!member) throw new Error('Nobody here')
  return member
}

test('every role can have every rarity, and named people have traits of their role', () => {
  for (const role of Object.keys(ROLES)) {
    const rarities = new Set(getPossibleTraits(role).map(({ rarity }) => rarity))
    expect(rarities.size, role).toBe(Object.keys(TRAIT_RARITIES).length)
  }
  for (const { id, role, traits = [] } of STAFF_CANDIDATES) {
    expect(traits.length, id).toBeGreaterThan(0)
    for (const trait of traits) expect(getPossibleTraits(role).map((t) => t.id)).toContain(trait)
  }
})

test('people get a few traits that do not contradict each other, and great ones are rare', () => {
  const count: Record<TraitRarity, number> = { flaw: 0, common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0, mythical: 0 }
  let rngState = 1
  let total = 0
  for (let i = 0; i < 20_000; i++) {
    const drawn = drawTraits(rngState, 'trader')
    rngState = drawn.rngState
    expect(drawn.traits.length).toBeGreaterThan(0)
    expect(drawn.traits.length).toBeLessThanOrEqual(TRAIT_COUNT_CHANCES.length)
    const traits = drawn.traits.flatMap((id) => TRAITS_BY_ID.get(id) ?? [])
    expect(new Set(traits.map(({ theme }) => theme)).size).toBe(drawn.traits.length)
    for (const { rarity } of traits) count[rarity]++
    total += traits.length
  }
  expect(count.legendary / total).toBeGreaterThan(0.005)
  expect(count.legendary / total).toBeLessThan(0.02)
  expect(count.mythical / total).toBeLessThan(0.002)
  expect(count.rare).toBeGreaterThan(count.legendary * 4)
  expect(count.common).toBeGreaterThan(count.flaw)
})

test('a trait counts through the normal pipeline and adds up with what was learned', () => {
  const plain = first(hired([]))
  expect(getPersonModifiers(plain).outputMult).toBe(1)
  expect(getPersonModifiers({ traits: ['diligent'], perks: ['luxury-watch'] }).outputMult).toBeCloseTo(1.1)
  expect(getSalary(first(hired(['modest'])))).toBeCloseTo(plain.salaryPerMinute * 0.85)
})

test('traits never change: not by a reset and not by a reload', () => {
  const member = first(hired(['rainmaker', 'steady']))
  for (const branch of getSkillTree('trader').branches) {
    expect(forgetBranch(member, branch).traits).toEqual(member.traits)
  }
  expect(first(reload(hired(['rainmaker', 'steady']))).traits).toEqual(['rainmaker', 'steady'])
  expect(first(reload(hired(['gone', 'steady', 'steady']))).traits).toEqual(['steady'])
  // Nothing left is a valid result too, and draws nothing new.
  expect(first(reload(hired([]))).traits).toEqual([])
})

test('every job in a factory has traits of its own, and the CEO too', () => {
  for (const role of [MANAGER_SLOT, LEADER_ROLE, ...KEY_POSTS.map(({ id }) => id), 'ceo']) {
    const own = getPossibleTraits(role).filter(({ roles }) => roles && roles.length <= 2)
    // Everyone in a factory shares one blessing, and the uncommon and epic perks are for the office only so far.
    const special = Object.keys(TRAIT_RARITIES).filter((rarity) => !['mythical', 'uncommon', 'epic'].includes(rarity))
    expect(special.every((rarity) => own.some((trait) => trait.rarity === rarity)), role).toBe(true)
    for (const { factoryModifiers, companyModifiers } of own) {
      expect(role === 'ceo' ? companyModifiers : factoryModifiers).toBeDefined()
    }
  }
  // Whoever a CEO finds is never picked by the player.
  for (const { id } of MANAGEMENT_POSTS) expect(getPossibleTraits(id)).toEqual([])
})

test('a visitor stays for a while, then someone else comes', () => {
  const state = createInitialState(1)
  const at = (days: number) => getVisitor({ ...state, tick: days * TICKS_PER_DAY }, 'floor')
  const seen = new Set<string>()
  for (let day = 0; day < VISITOR_STAY_DAYS * 20; day += 10) {
    const visitor = at(day)
    if (!visitor) throw new Error('Nobody here')
    expect(visitor.leavesInDays).toBeGreaterThan(0)
    expect(visitor.leavesInDays).toBeLessThanOrEqual(VISITOR_STAY_DAYS)
    expect(at(day + visitor.leavesInDays - 1)?.person.id).toBe(visitor.person.id)
    expect(at(day + visitor.leavesInDays)?.person.id).not.toBe(visitor.person.id)
    seen.add(visitor.person.id)
  }
  expect(seen.size).toBeGreaterThanOrEqual(20)
})

test('a key person keeps what they were born with, and it counts for the factory', () => {
  const start = createTestFactory(1, {
    industryId: 'car-parts',
    lines: 4,
    tierId: 'workshop',
    managerId: 'manager-raul',
    budget: 0,
  })
  const rich = (state: GameState): GameState => {
    const id = getMainCompany(state)?.id ?? ''
    const account = state.accounts[id]
    return account ? { ...state, accounts: { ...state.accounts, [id]: { ...account, cash: 1e7 } } } : state
  }
  const visitor = getVisitor(start, 'floor')?.person
  if (!visitor) throw new Error('Nobody here')
  const hiredState = hireKeyPerson(rich(start), 'floor', visitor.id)
  if (!hiredState.ok) throw new Error(hiredState.error)
  const floorOf = (state: GameState | null) => {
    const main = state && getMainCompany(state)
    return main && getKeyPersonIn(main.factory, 'floor')
  }
  expect(floorOf(hiredState.state)?.traits).toEqual(getBornTraits({ ...visitor, role: 'floor' }))
  expect(floorOf(reload(hiredState.state))).toEqual(floorOf(hiredState.state))
  expect(getVisitor(hiredState.state, 'floor')).toBeNull()

  const factory = getMainCompany(start)?.factory
  if (!factory) throw new Error('No factory')
  const withTraits = (traits: string[]) =>
    getFactoryModifiers(changeKeyPerson(factory, MANAGER_SLOT, (person) => ({ ...person, traits })))
  expect(withTraits([]).growthMult).toBe(1)
  expect(withTraits(['builder']).growthMult).toBeCloseTo(1.2)
})

test('people from an old save get traits, the same ones with every load', () => {
  const staff = migrateSave(saveV4)?.staff ?? []
  expect(staff.length).toBeGreaterThan(0)
  for (const { traits } of staff) expect(traits.length).toBeGreaterThan(0)
  expect(migrateSave(saveV4)?.staff).toEqual(staff)
})

test('a better trait makes hiring dearer, and a flaw cheaper', () => {
  const priceOf = (rarity: TraitRarity) => {
    const trait = TRAITS.find((t) => t.rarity === rarity)
    if (!trait) throw new Error(rarity)
    // Someone who talks about it, because the price only follows what a person tells.
    const id = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].find((name) => getShowDay({ id: name }, trait) === 0)
    return getTraitPriceMult({ id: id ?? '', traits: [trait.id] })
  }
  expect(priceOf('flaw')).toBeLessThan(1)
  expect(priceOf('common')).toBeGreaterThan(1)
  expect(priceOf('rare')).toBeGreaterThan(priceOf('common'))
  expect(priceOf('legendary')).toBeGreaterThan(priceOf('rare'))
})

test('a legendary recruit is news and stays long enough to be seen', () => {
  let state = createInitialState(2)
  const known = new Set(state.recruits.pool.map(({ person }) => person.id))
  let stars = 0
  for (let day = 0; day < 30_000; day++) {
    state = updateRecruits({ ...state, tick: state.tick + TICKS_PER_DAY })
    for (const { person, leavesTick } of state.recruits.pool) {
      if (known.has(person.id)) continue
      known.add(person.id)
      const isNews = state.journal[0]?.kind === 'starRecruit' && state.journal[0].subjectId === person.id
      expect(isNews).toBe(findStarTrait(person) !== undefined)
      if (!isNews) continue
      stars++
      expect(leavesTick - state.tick).toBeGreaterThan(600 * TICKS_PER_DAY)
    }
  }
  expect(stars).toBeGreaterThan(0)
})

test('the player sees the traits of candidates and staff', () => {
  const state = hired(['rainmaker'])
  const known = { ...state, insight: { ...state.insight, days: { 'trader-mina-park': INSIGHT_FULL_DAYS } } }
  const view = getStaffTabView(known)
  expect(view.members[0]?.traits.traits[0]).toMatchObject({ name: 'Rainmaker', rarityName: 'Legendary' })
  for (const candidate of view.candidates) expect(candidate.traits.known).toBe(0)
})
