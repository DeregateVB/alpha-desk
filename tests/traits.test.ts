import { expect, test } from 'vitest'
import { TICKS_PER_DAY } from '../src/data/config'
import { ROLES } from '../src/data/roles'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { TRAIT_COUNT_CHANCES, TRAIT_RARITIES, TRAITS, TRAITS_BY_ID } from '../src/data/traits'
import { hireStaff } from '../src/engine/actions'
import { getPersonModifiers, getSalary } from '../src/engine/person'
import { updateRecruits } from '../src/engine/recruits'
import { migrateSave } from '../src/engine/save'
import { getStaffTabView } from '../src/engine/selectors'
import { forgetBranch, getSkillTree } from '../src/engine/skillTree'
import { createInitialState } from '../src/engine/state'
import { drawTraits, findStarTrait, getPossibleTraits, getTraitPriceMult } from '../src/engine/traits'
import type { GameState, StaffMember, TraitRarity } from '../src/types/game'
import saveV4 from './save-v4.json'

const reload = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))
const hired = (traits: string[]): GameState => {
  const result = hireStaff(createInitialState(1), 'trader-mina-park')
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
  const count: Record<TraitRarity, number> = { flaw: 0, common: 0, rare: 0, legendary: 0 }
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

test('people from an old save get traits, the same ones with every load', () => {
  const staff = migrateSave(saveV4)?.staff ?? []
  expect(staff.length).toBeGreaterThan(0)
  for (const { traits } of staff) expect(traits.length).toBeGreaterThan(0)
  expect(migrateSave(saveV4)?.staff).toEqual(staff)
})

test('a better trait makes hiring dearer, and a flaw cheaper', () => {
  const priceOf = (rarity: TraitRarity) =>
    getTraitPriceMult({ traits: TRAITS.filter((t) => t.rarity === rarity).slice(0, 1).map(({ id }) => id) })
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
  const view = getStaffTabView(hired(['rainmaker']))
  expect(view.members[0]?.traits[0]).toMatchObject({ name: 'Rainmaker', rarityName: 'Legendary' })
  for (const candidate of view.candidates) expect(candidate.traits.length).toBeGreaterThan(0)
})
