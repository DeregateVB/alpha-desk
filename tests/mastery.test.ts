import { describe, expect, it } from 'vitest'
import { MAX_SKILL, MAX_STAFF_LEVEL, MAX_STAT } from '../src/data/config'
import { getCreditRegime, getCrowdingIndex, getBorrowBps } from '../src/engine/credit'
import { getTeaching } from '../src/engine/experience'
import { bandPromotionGate, getMasteryRank, getStatTier, getUnlocked, overflowStatCurve } from '../src/engine/mastery'
import { getMarket } from '../src/engine/listings'
import { getPersonModifiers } from '../src/engine/person'
import { getSkillLimit } from '../src/engine/potential'
import { migrateSave } from '../src/engine/save'
import { getThoughtsAtOnce } from '../src/engine/desk/sideLooks'
import { getWatchlistSize } from '../src/engine/watchlist'
import { getEffectiveness } from '../src/engine/staffMember'
import { createInitialState, SAVE_VERSION } from '../src/engine/state'
import { grantLevels } from '../src/engine/staff'
import { createTestPerson } from '../balance/setups'

const trader = (skill: number, level = 1) => ({ ...createTestPerson('trader', skill), level })

describe('past 99', () => {
  it('changes nothing up to 99', () => {
    for (let value = 1; value <= MAX_SKILL; value++) expect(overflowStatCurve(value)).toBe(value)
    expect(getMasteryRank(trader(99).skills)).toBe(0)
    expect(getSkillLimit({ potential: { limit: 70, guessAt: 0 }, level: 99 })).toBe(70)
  })

  it('counts every further point for more, always less, and never much', () => {
    expect(overflowStatCurve(134)).toBeGreaterThan(overflowStatCurve(119))
    expect(overflowStatCurve(MAX_STAT)).toBeLessThan(140)
    expect(getStatTier(150)).toBe(2)
    expect(getStatTier(240)).toBe(3)
  })

  it('makes 180 clearly better than 80, within bounds', () => {
    const [low, high] = [trader(80), trader(180)]
    expect(getEffectiveness(high)).toBeGreaterThan(getEffectiveness(low))
    expect(getEffectiveness(high)).toBeLessThan(2 * getEffectiveness(low))
    expect(getPersonModifiers(high).studyMult).toBeGreaterThan(getPersonModifiers(low).studyMult)
    expect(getPersonModifiers(high).studyMult).toBeLessThan(1.5)
  })

  it('lets a starting intern grow on into the hundreds, at level 150 and 300', () => {
    const state = createInitialState(7)
    const intern = { ...createTestPerson('trader', 42), potential: { limit: 60, guessAt: 0 } }
    const at = (levels: number) => grantLevels({ ...state, staff: [intern] }, levels).staff[0]!
    const best = (levels: number) => Math.max(...Object.values(at(levels).skills).map((value) => value ?? 0))
    expect(best(98)).toBeLessThanOrEqual(60)
    expect(best(150)).toBeGreaterThan(MAX_SKILL)
    expect(best(299)).toBeGreaterThan(200)
    expect(best(299)).toBeLessThanOrEqual(MAX_STAT)
    expect(at(299).level).toBe(MAX_STAFF_LEVEL)
    for (const value of Object.values(getPersonModifiers(at(299)))) expect(Number.isFinite(value)).toBe(true)
  })

  it('gives a veteran of level 150 more than one of level 80', () => {
    expect(getWatchlistSize(trader(70, 150))).toBeGreaterThan(getWatchlistSize(trader(70, 80)))
    expect(getUnlocked('trader', 200, 'thoughts')).toBe(1)
    expect(getThoughtsAtOnce(trader(180, 250))).toBeGreaterThan(getThoughtsAtOnce(trader(80, 80)))
    expect(getTeaching(trader(180, 150))).toBeGreaterThan(getTeaching(trader(80, 150)))
  })

  it('holds levels back only for a firm without a name', () => {
    expect(bandPromotionGate(0)).toBe(199)
    expect(bandPromotionGate(200)).toBe(MAX_STAFF_LEVEL)
  })
})

describe('credit', () => {
  it('follows the market cycle, and crowding stays between 0 and 1', () => {
    const state = createInitialState(3)
    expect(getCreditRegime(state)).toBe('easing')
    expect(getCreditRegime({ tick: 99, macro: { regimeId: 'downturn', startedTick: 0, shiftTick: 1000 } })).toBe('credit_stress')
    const def = getMarket(state).stocks[0]!
    expect(getCrowdingIndex(state, def)).toBe(0)
    expect(getBorrowBps(state, def)).toBe(25)
  })
})

it('saves version 10, and a version 9 game goes on', () => {
  const state = { ...createInitialState(5), staff: [trader(180, 150)] }
  const saved = JSON.parse(JSON.stringify(state))
  expect(SAVE_VERSION).toBe(10)
  expect(migrateSave(saved)?.staff[0]?.skills).toEqual(state.staff[0]!.skills)
  expect(migrateSave({ ...saved, saveVersion: 9 })?.saveVersion).toBe(10)
})
