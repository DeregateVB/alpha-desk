import { expect, test } from 'vitest'
import { STOCKS } from '../src/data/assets'
import { CLOSED_REMEMBERED_TICKS, SPIN_OFF_SALES } from '../src/data/config'
import { ORIGINS, ORIGINS_BY_ID } from '../src/data/origins'
import { foundCompany } from '../src/engine/founding'
import { getStory } from '../src/engine/origins'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { closeCompany, goPublic } from '../src/engine/stockMarket'
import type { CompanyState, GameState } from '../src/types/game'

interface Newcomer {
  company: CompanyState
  state: GameState
}

function foundMany(state: GameState, count = 600): Newcomer[] {
  return Array.from({ length: count }, (_, i) => i + 1).flatMap((seed) => {
    const next = foundCompany(state, 'new', seed * 7919).state
    // Without a free name nobody is founded.
    return next.companies.new ? { company: next.companies.new, state: next } : []
  })
}

const from = (newcomers: Newcomer[], id: string) => newcomers.filter(({ company }) => company.origin?.id === id)

test('the companies of the first day only have stories that need nobody else', () => {
  const start = createInitialState(1)
  const origins = Object.values(start.companies).flatMap(({ origin }) => origin ?? [])
  expect(new Set(origins.map(({ id }) => id))).toEqual(
    new Set(ORIGINS.filter(({ needs }) => !needs).map(({ id }) => id)),
  )
})

test('people and customers of a bankrupt company turn up again, for a while', () => {
  const full = { ...createInitialState(1), tick: 1_000 }
  expect(from(foundMany(full), 'veterans')).toEqual([])

  const lost = STOCKS.find(({ sector }) => sector === 'Healthcare')
  if (!lost) throw new Error('No stock')
  const closed = closeCompany(full, lost.id)
  expect(closed.listings.removed[lost.id]?.closed).toEqual({ sector: 'Healthcare', tick: 1_000 })
  const veterans = from(foundMany(closed), 'veterans')
  expect(veterans.length).toBeGreaterThan(0)
  for (const { company } of veterans) expect(getStory(company)?.text).toContain(lost.name)

  const later = { ...closed, tick: closed.tick + CLOSED_REMEMBERED_TICKS + 1 }
  expect(from(foundMany(later), 'veterans')).toEqual([])
})

test('what a giant splits off is gone from the giant', () => {
  const state = { ...createInitialState(1), tick: 1_000 }
  const parts = from(foundMany(state), 'spin-off')
  expect(parts.length).toBeGreaterThan(0)
  for (const { company, state: next } of parts) {
    const parent = Object.entries(state.companies).find(([, { name }]) => name === company.origin?.other)
    if (!parent) throw new Error('No parent')
    const after = next.companies[parent[0]]
    expect((after?.revenueAnnual ?? 0) + company.revenueAnnual).toBeCloseTo(parent[1].revenueAnnual, 0)
    expect(company.revenueAnnual).toBeLessThanOrEqual(SPIN_OFF_SALES)
    expect(company.lines[0]?.goodId).toBe(parent[1].lines[0]?.goodId)
  }
})

test('the news of a new stock tells its story', () => {
  const state = createInitialState(1)
  const entry = Object.entries(state.companies).find(([, { origin }]) => origin?.id === 'inventor')
  if (!entry) throw new Error('No inventor')
  const result = goPublic(state, entry[0])
  if (!result.ok) throw new Error(result.error)
  const headline = ORIGINS_BY_ID.get('inventor')?.headline ?? ''
  expect(JSON.stringify(result.state.journal)).toContain(headline)
})

test('a save keeps stories, and one with an unknown story or none still loads', () => {
  const state = createInitialState(1)
  const save = (origin: unknown) => {
    const [id = ''] = Object.keys(state.companies).filter((key) => key.startsWith('founded-'))
    const companies = { ...state.companies, [id]: { ...state.companies[id], origin } }
    return migrateSave(JSON.parse(JSON.stringify({ ...state, companies })))?.companies[id]
  }
  expect(migrateSave(JSON.parse(JSON.stringify(state)))).toEqual(state)
  const gone = save({ id: 'gone', founder: 'Ada', tick: 5 })
  expect(gone && getStory(gone)).toBeNull()
  expect(save('broken')?.origin).toBeUndefined()
})
