import { expect, test } from 'vitest'
import { PROOF_SAME_DAYS, TICKS_PER_DAY } from '../src/data/config'
import { PERKS_BY_ID } from '../src/data/perks'
import { SKILL_STEPS } from '../src/data/skillTrees'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { TRAITS } from '../src/data/traits'
import { fireStaff } from '../src/engine/actions'
import { findAvoided, findCaused, getDecidingPerks, getProofView, noteProof, type Outcome } from '../src/engine/proof'
import { migrateSave } from '../src/engine/save'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import type { GameState, Perk, StaffMember } from '../src/types/game'
import { runDays } from './helpers'

const calmTrait = TRAITS.find(({ modifiers }) => (modifiers.temptationMult ?? 1) <= 0.5)!
const holdTrait = TRAITS.find(({ leanings }) => (leanings?.comeback ?? 0) > 0)!
const calmStep = SKILL_STEPS.find(({ modifiers }) => (modifiers.temptationMult ?? 1) < 1)!

function createTrader(change: Partial<StaffMember> = {}): StaffMember {
  const candidate = STAFF_CANDIDATES.find(({ role }) => role === 'trader')!
  const skills = Object.fromEntries(Object.keys(candidate.skills).map((key) => [key, 20]))
  return { ...createStaffMember({ ...candidate, id: 'tess', name: 'Tess', skills }, 'firm'), traits: [], perks: [], ...change }
}

const withTrader = (change?: Partial<StaffMember>, seed = 1): GameState => ({
  ...createInitialState(seed),
  staff: [createTrader(change)],
})

const hype: Outcome = { assetId: 'a', action: 'buy', trap: 'hype' }
const sale: Outcome = { assetId: 'a', action: 'sell', trap: null }

test('a perk counts only for what it changed', () => {
  const calm: Perk = PERKS_BY_ID.get(calmTrait.id)!
  const hold: Perk = PERKS_BY_ID.get(holdTrait.id)!
  expect(findAvoided(calm, null, hype)).toBe('hypeAvoided')
  expect(findAvoided(calm, null, { ...hype, action: 'sell' })).toBe('panicAvoided')
  expect(findAvoided(calm, null, { ...hype, trap: 'rumour' })).toBe('rumourAvoided')
  // They did the same anyway, or only something sensible was missed.
  expect(findAvoided(calm, hype, hype)).toBeNull()
  expect(findAvoided(calm, null, { ...hype, trap: null })).toBeNull()
  expect(findCaused(calm, hype, null)).toBe('hypeFollowed')
  expect(findAvoided(hold, null, sale)).toBe('saleAvoided')
  expect(findAvoided(calm, null, sale)).toBeNull()
  // Selling something else instead is not holding on.
  expect(findAvoided(hold, { ...sale, assetId: 'b' }, sale)).toBeNull()
  expect(findCaused(hold, sale, null)).toBe('soldEarly')
})

test('the same story counts once, and a later one counts again', () => {
  let state = noteProof(withTrader(), 'tess', calmStep.id, 'hypeAvoided', 'a')
  state = noteProof({ ...state, tick: state.tick + TICKS_PER_DAY }, 'tess', calmStep.id, 'hypeAvoided', 'a')
  const times = () => state.proof.tess?.[calmStep.id]?.hypeAvoided?.times
  expect(times()).toBe(1)
  state = noteProof(state, 'tess', calmStep.id, 'hypeAvoided', 'b')
  expect(times()).toBe(2)
  state = noteProof({ ...state, tick: state.tick + PROOF_SAME_DAYS * TICKS_PER_DAY }, 'tess', calmStep.id, 'hypeAvoided', 'a')
  expect(times()).toBe(3)
})

test('a calm trader stays out of hypes in a real game, and it survives a save', { tags: 'slow', timeout: 120_000 }, () => {
  let state = withTrader({ perks: [calmStep.id], traits: [calmTrait.id] })
  for (let day = 0; day < 3_000 && Object.keys(state.proof).length === 0; day += 100) state = runDays(state, 100)
  const found = Object.values(state.proof.tess ?? {})
  expect(found.some(({ hypeAvoided, panicAvoided }) => hypeAvoided || panicAvoided)).toBe(true)
  expect(migrateSave(JSON.parse(JSON.stringify(state)))?.proof).toEqual(state.proof)
  const fired = fireStaff(state, 'tess')
  expect(fired.ok && fired.state.proof).toEqual({})
})

test('unknown people, perks and words in a save are dropped', () => {
  const count = { times: 2, recent: { a: 0 } }
  const mine: Record<string, unknown> = { toString: count, hypeAvoided: count, panicked: 'x' }
  const proof: Record<string, unknown> = {
    gone: { [calmStep.id]: { hypeAvoided: count } },
    tess: { nothing: { hypeAvoided: count }, [calmStep.id]: mine },
  }
  const raw = { ...withTrader(), proof }
  expect(migrateSave(JSON.parse(JSON.stringify(raw)))?.proof).toEqual({ tess: { [calmStep.id]: { hypeAvoided: count } } })
})

test('the page names every perk that could change a decision, but no secret', () => {
  const state = withTrader({ perks: [calmStep.id], traits: [calmTrait.id] })
  const view = getProofView(state, state.staff[0]!)
  expect(view.find(({ id }) => id === calmStep.id)?.seen).toEqual([])
  // They are new, so what they hide stays out, also once it did something.
  const secret = TRAITS.find((trait) => trait.isSecret && getDecidingPerks({ traits: [trait.id], perks: [] }).length > 0)
  if (!secret) return
  const other = withTrader({ traits: [secret.id] })
  const noted = noteProof(other, 'tess', secret.id, 'hypeAvoided', 'a')
  expect(getProofView(noted, noted.staff[0]!)).toEqual([])
})
