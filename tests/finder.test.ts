import { describe, expect, it } from 'vitest'
import { createTestPerson, withStaff } from '../balance/setups'
import { TABS } from '../src/data/tabs'
import { findInGame, listPlaces } from '../src/engine/finder'
import { getMarket } from '../src/engine/listings'
import { createInitialState } from '../src/engine/state'
import { getTabs } from '../src/engine/worlds'
import { withCompany } from './helpers'

const start = createInitialState(1)
const find = (search: string, state = start, world: 'firm' | 'company' = 'firm') =>
  findInGame(state, world, search, 5).flatMap(({ found }) => found)

describe('finding things', () => {
  it('lists every tab that is there, and what each is for', () => {
    expect(listPlaces(start, 'firm').map(({ tab }) => tab)).toEqual(getTabs('firm', start).map(({ id }) => id))
    for (const { about } of TABS) expect(about.length).toBeLessThan(80)
  })

  it('leads to a person, wherever they are', () => {
    const trader = { ...createTestPerson('trader', 30), name: 'Zora Quill' }
    expect(find('quill zora', withStaff(start, trader))[0]).toMatchObject({ place: { tab: 'staff', page: 'team' }, picked: trader.id })
    const seeker = findInGame(start, 'firm', 'intern', 5).find(({ id }) => id === 'seekers')?.found[0]
    expect(seeker).toMatchObject({ place: { tab: 'staff', page: 'hire' } })
  })

  it('leads to a stock in the firm, and to the page of the company in the other world', () => {
    const def = getMarket(start).assets.find(({ kind }) => kind !== 'etf')!
    expect(find(def.ticker)).toContainEqual(expect.objectContaining({ picked: def.id, place: { tab: 'market', page: 'assets' } }))
    expect(find(def.ticker, withCompany(), 'company')).toContainEqual(expect.objectContaining({ companyId: def.id }))
  })

  it('names no place twice, and none that the player cannot open yet', () => {
    const places = findInGame(withCompany(), 'firm', 'news', 20).find(({ id }) => id === 'places')?.found ?? []
    expect(new Set(places.map(({ title }) => title)).size).toBe(places.length)
    expect(find('rules').some(({ place }) => place.tab === 'automation')).toBe(false)
  })

  it('finds nothing for nothing', () => {
    expect(find('  ')).toEqual([])
    expect(find('qqqq')).toEqual([])
  })
})
