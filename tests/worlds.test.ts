import { describe, expect, it } from 'vitest'
import { TABS, WORLDS, type WorldId } from '../src/data/tabs'
import { findWorld, getPages, getTabs } from '../src/engine/worlds'
import { createTestPerson, withStaff } from '../balance/setups'
import { createInitialState } from '../src/engine/state'
import type { GameState } from '../src/types/game'
import { withCompany } from './helpers'

const state = withCompany()

describe('the two worlds', () => {
  it('have a tab each to open with, and unique ids', () => {
    for (const { id } of WORLDS) expect(getTabs(id, state).length).toBeGreaterThan(0)
    expect(new Set(TABS.map(({ id }) => id)).size).toBe(TABS.length)
    for (const { worlds } of TABS) expect(worlds.length).toBeGreaterThan(0)
  })

  it('show no tab of the other one', () => {
    const company = getTabs('company', state).map(({ id }) => id)
    expect(company).not.toContain('staff')
    expect(company).not.toContain('market')
    expect(getTabs('firm', state).map(({ id }) => id)).not.toContain('factory')
  })

  it('stay open for a shared tab, and change for one of the other world', () => {
    expect(findWorld('news', 'company')).toBe('company')
    expect(findWorld('news', 'firm')).toBe('firm')
    expect(findWorld('factory', 'firm')).toBe('company')
  })

  it('have subtabs with ids of their own', () => {
    expect(getPages('staff', 'firm', state).length).toBeGreaterThan(1)
    expect(getPages('wiki', 'firm', state)).toEqual([])
    for (const { id } of TABS) {
      const pages = getPages(id, 'firm', state).map((page: { id: string }) => page.id)
      expect(new Set(pages).size).toBe(pages.length)
    }
  })

  it('hide a subtab that belongs to the other one', () => {
    const early = (world: WorldId) => getPages('news', world, state).some(({ id }) => id === 'early')
    expect(early('firm')).toBe(true)
    expect(early('company')).toBe(false)
  })

  it('show a new firm only what it can use, and the rest once it can', () => {
    const start = createInitialState(1)
    const seen = (at: GameState) => ({
      tabs: getTabs('firm', at).map(({ id }) => id),
      firm: getPages('firm', 'firm', at).map(({ id }) => id),
      market: getPages('market', 'firm', at).map(({ id }) => id),
      office: getPages('office', 'firm', at).map(({ id }) => id),
    })
    expect(seen(start).tabs).not.toContain('automation')
    expect(seen(start)).toMatchObject({ firm: ['goals'], market: ['assets'], office: ['office', 'gear', 'costs'] })

    const trader = createTestPerson('trader', 30)
    const traded = { ...trader, record: { ...trader.record, closedTrades: 1 } }
    const grown: GameState = {
      ...withStaff(start, traded, createTestPerson('analyst', 30), createTestPerson('officeManager', 30)),
      firmPath: { ...start.firmPath, stageId: 'small-firm' },
      office: { ...start.office, tierId: 'co-working-suite' },
    }
    expect(seen(grown).tabs).toContain('automation')
    expect(seen(grown)).toMatchObject({ firm: ['goals', 'clients', 'fund'], market: ['assets', 'gems'] })
    expect(seen(grown).office).toContain('seats')
  })
})
