import { describe, expect, it } from 'vitest'
import { createGame, createTestPerson, withStaff } from '../balance/setups'
import { MENTOR } from '../src/data/experience'
import { MAX_SKILL } from '../src/data/config'
import { RECRUIT_CEILING } from '../src/data/recruits'
import { getTeaching } from '../src/engine/experience'
import { getRecruitCeiling } from '../src/engine/hiringPool'
import { createRecruits } from '../src/engine/recruits'
import { drawTraits } from '../src/engine/traits'
import { getTraderDeskView } from '../src/engine/views/desk'
import { TRAITS_BY_ID, TRAIT_RARITIES } from '../src/data/traits'

describe('recruit ceilings', () => {
  it('rise with the name of the firm until nothing is held back', () => {
    expect(getRecruitCeiling(0)).toBe(RECRUIT_CEILING.nameless)
    expect(getRecruitCeiling(RECRUIT_CEILING.fullAt)).toBe(MAX_SKILL)
    expect(getRecruitCeiling(0.3)).toBeGreaterThan(RECRUIT_CEILING.nameless)
  })

  it('holds the first pool of a new game below it, unless somebody is already that good', () => {
    for (let seed = 1; seed <= 200; seed++) {
      for (const { person } of createRecruits(seed, 0).pool) {
        const best = Math.max(...Object.values(person.skills))
        expect(person.potential?.limit).toBeLessThanOrEqual(Math.max(RECRUIT_CEILING.nameless, best + 6))
      }
    }
  })
})

describe('mentors', () => {
  const person = { ...createTestPerson('trader', 40), level: MENTOR.level }

  it('lets somebody who reached their limit teach early', () => {
    expect(getTeaching(person)).toBe(0)
    expect(getTeaching({ ...person, potential: { limit: 40, guessAt: 0.5 } })).toBeGreaterThanOrEqual(MENTOR.teaching)
    expect(getTeaching({ ...person, potential: { limit: 90, guessAt: 0.5 } })).toBe(0)
  })
})

describe('Star Magnet', () => {
  const count = (stars: number): number => {
    let found = 0
    for (let seed = 1; seed <= 2000; seed++) {
      found += drawTraits(seed, 'trader', stars).traits.filter((id) => TRAIT_RARITIES[TRAITS_BY_ID.get(id)!.rarity].isNews).length
    }
    return found
  }

  it('brings more rare born traits, and changes nothing at 1', () => {
    expect(drawTraits(7, 'trader', 1)).toEqual(drawTraits(7, 'trader'))
    expect(count(1.6)).toBeGreaterThan(count(1))
  })
})

describe('why a trader buys nothing', () => {
  it('says that no cash is free', () => {
    const trader = createTestPerson('trader', 50)
    const state = withStaff(createGame(1, 0), trader)
    expect(getTraderDeskView(state, trader).holdUp).toMatch(/Buys nothing/)
    expect(getTraderDeskView(withStaff(createGame(1, 40_000), trader), trader).holdUp).toBeNull()
  })
})
