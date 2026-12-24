import { describe, expect, it } from 'vitest'
import { TABS, WORLDS, type WorldId } from '../src/data/tabs'
import { findWorld, getPages, getTabs } from '../src/engine/worlds'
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
    expect(getPages('staff', 'firm').length).toBeGreaterThan(1)
    expect(getPages('wiki', 'firm')).toEqual([])
    for (const { id } of TABS) {
      const pages = getPages(id, 'firm').map((page: { id: string }) => page.id)
      expect(new Set(pages).size).toBe(pages.length)
    }
  })

  it('hide a subtab that belongs to the other one', () => {
    const early = (world: WorldId) => getPages('news', world).some(({ id }) => id === 'early')
    expect(early('firm')).toBe(true)
    expect(early('company')).toBe(false)
  })
})
