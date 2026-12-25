import { asPerson } from '../balance/grades'
import { describe, expect, it } from 'vitest'
import { SITE_TIERS } from '../src/data/sites'
import { BUILDING_MATERIALS } from '../src/data/construction'
import { GOODS_BY_ID } from '../src/data/goods'
import { MANAGER_GRADES } from '../src/data/managers'
import { REGIONS } from '../src/data/regions'
import { applyForPermit, buildSections, buyLines, foundCompany, setLeaderSpending } from '../src/engine/actions'
import {
  getBuildingPrice,
  getLineBuildDays,
  getSectionDays,
  getSectionsCost,
} from '../src/engine/construction'
import { getBuiltArea, getFactoryCosts, getPlannedArea, getMainCompany, getSiteBranch, getSiteSlots } from '../src/engine/factory'
import { getFactoryView } from '../src/engine/factoryView'
import { createKeyPerson } from '../src/engine/keyPeople'
import { parseSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import type { FactoryState, GameState, GoodState, KeyPerson } from '../src/types/game'
import { createTestFactory, unwrap } from '../balance/setups'
import { runDays } from './helpers'

const [workshop] = SITE_TIERS
const [home] = REGIONS
const main = (state: GameState) => {
  const found = getMainCompany(state)
  if (!found || !home) throw new Error('No company')
  return found
}
const found = (industryId = 'food') =>
  unwrap(foundCompany(createInitialState(3), industryId, 'Brightline'))
const withGood = (state: GameState, id: string, change: Partial<GoodState>): GameState => ({
  ...state,
  goods: { ...state.goods, [id]: { price: 1, ...state.goods[id], ...change } },
})
const cost = (state: GameState) => getSectionsCost(state, main(state), workshop, home!, 1)
const days = (state: GameState) => getSectionDays(state, main(state), workshop)

/** One open workshop with one finished line. */
const withLine = (factory: FactoryState, manager: KeyPerson | null = null): FactoryState => ({
  ...factory,
  sites: [
    {
      id: 1,
      tierId: 'workshop',
      status: 'open',
      permitTick: 0,
      lines: 1,
      building: [],
      upgrades: [],
      team: { manager, keyPeople: {} },
    },
  ],
})

describe('building', () => {
  it('needs materials that exist, and leaves a part for land and work', () => {
    for (const { goodId } of BUILDING_MATERIALS) expect(GOODS_BY_ID.has(goodId), goodId).toBe(true)
    expect(BUILDING_MATERIALS.reduce((sum, { share }) => sum + share, 0)).toBeLessThan(0.9)
  })

  it('costs more when a material does, and exactly the usual price otherwise', () => {
    const state = found()
    expect(cost(state)).toBeCloseTo(workshop.cost)
    expect(cost(withGood(state, 'concrete', { price: 1.5 }))).toBeGreaterThan(workshop.cost * 1.05)
    expect(cost(withGood(state, 'concrete', { price: 0.7 }))).toBeLessThan(workshop.cost)
  })

  it('takes longer when materials are scarce, but always goes on', () => {
    const state = found()
    let scarce = state
    for (const { goodId } of BUILDING_MATERIALS) {
      scarce = withGood(scarce, goodId, { buyers: { annual: 1, shortage: 0.7 } })
    }
    expect(days(state)).toBe(workshop.sectionDays)
    expect(days(scarce)).toBeGreaterThan(workshop.sectionDays * 1.5)
    expect(days(scarce)).toBeLessThan(workshop.sectionDays * 3)
  })

  it('is cheaper for a company that makes the materials, itself or in a subsidiary', () => {
    const maker = found('building-materials')
    expect(getBuildingPrice(maker, main(maker))).toBe(1)
    const making = { ...main(maker), factory: withLine(main(maker).factory) }
    expect(getBuildingPrice(maker, making)).toBeLessThan(1)
    const state = found()
    const supplier = Object.keys(state.companies).find((id) =>
      state.companies[id]?.lines.some(({ goodId }) => goodId === 'beams'),
    )
    if (!supplier) throw new Error('Nobody makes beams')
    const owned = {
      ...state,
      companies: {
        ...state.companies,
        [supplier]: { ...state.companies[supplier]!, ownerId: main(state).id },
      },
    }
    expect(getBuildingPrice(owned, main(owned))).toBeLessThan(1)
    const scarce = withGood(owned, 'beams', { buyers: { annual: 1, shortage: 0.7 } })
    expect(days(scarce)).toBe(workshop.sectionDays)
  })

  it('goes faster with a manager who learned it', () => {
    const state = found()
    const { factory } = main(state)
    const [person] = MANAGER_GRADES
    if (!person) throw new Error('Nobody to hire')
    const manager = { ...createKeyPerson(asPerson(person), 'manager'), perks: ['manager-ready-to-grow'] }
    const staffed = withLine(factory, manager)
    const [site] = staffed.sites
    if (!site) throw new Error('No site')
    const branch = getSiteBranch(staffed, site)
    expect(getSectionDays(state, { ...main(state), factory: staffed }, workshop)).toBeLessThan(workshop.sectionDays)
    expect(getLineBuildDays(staffed, branch)).toBeLessThan(branch.line.buildDays)
  })

  it('survives a reload while the work goes on, and then opens', { tags: 'slow' }, () => {
    const permitted = runDays(unwrap(applyForPermit(found(), 'workshop')), workshop.permitDays)
    const building = unwrap(buildSections(permitted, 1, 1))
    const loaded = parseSave(JSON.stringify(building))
    if (!loaded) throw new Error('Not loaded')
    expect(main(loaded).factory.sites[0]?.status).toBe('building')
    expect(getFactoryView(loaded)?.sites[0]?.work?.nextDays).toBeGreaterThan(0)
    expect(main(runDays(loaded, workshop.sectionDays - 1)).factory.sites[0]?.status).toBe('building')
    expect(main(runDays(loaded, workshop.sectionDays)).factory.sites[0]?.status).toBe('open')
  })
})

describe('building in sections', () => {
  const [, hall] = SITE_TIERS
  if (!hall) throw new Error('No hall')
  /** A company with a permit for a hall and enough money. */
  const permitted = (industryId = 'food') => {
    const state = found(industryId)
    const { id } = main(state)
    const account = state.accounts[id]!
    const rich = { ...state, accounts: { ...state.accounts, [id]: { ...account, cash: 1e9 } } }
    let ready = runDays(unwrap(applyForPermit(rich, 'hall')), 400)
    // A shortage would make the work longer, and which one there is by now is luck.
    for (const { goodId } of BUILDING_MATERIALS) {
      const buyers = ready.goods[goodId]?.buyers
      if (buyers) ready = withGood(ready, goodId, { buyers: { ...buyers, shortage: 0 } })
    }
    return ready
  }
  const site = (state: GameState) => main(state).factory.sites[0]!
  const cash = (state: GameState) => state.accounts[main(state).id]!.cash
  const paid = (before: GameState, count: number) =>
    cash(before) - cash(unwrap(buildSections(before, 1, count)))

  it('opens one after the other, and lines fit in at once', { tags: 'slow', timeout: 120_000 }, () => {
    const start = unwrap(buildSections(permitted(), 1, 3))
    const first = runDays(start, hall.sectionDays)
    expect(site(first)).toMatchObject({ status: 'open', area: 1_000 })
    expect(site(first).sections).toHaveLength(2)
    expect(getSiteSlots(main(first).factory, site(first))).toBe(5)
    expect(buyLines(first, 1, 6).ok).toBe(false)
    const more = unwrap(buyLines(first, 1, 5))
    expect(getBuiltArea(site(runDays(more, hall.sectionDays)))).toBe(2_000)
    expect(getBuiltArea(site(runDays(more, 2 * hall.sectionDays)))).toBe(3_000)
  })

  it('waits for the crews, and never builds more than the permit allows', { tags: 'slow' }, () => {
    const start = unwrap(buildSections(permitted(), 1, 2))
    const more = unwrap(buildSections(start, 1, 1))
    const [, second = 0, third = 0] = site(more).sections ?? []
    expect(third - second).toBe(hall.sectionDays * 20)
    expect(buildSections(more, 1, 8).ok).toBe(false)
    const full = unwrap(buildSections(more, 1, 'max'))
    expect(site(full).sections).toHaveLength(10)
    expect(buildSections(full, 1, 1).ok).toBe(false)
  })

  it('is cheaper in one large order, and a full site costs the usual price', { tags: 'slow' }, () => {
    const state = permitted()
    const price = getBuildingPrice(state, main(state))
    expect(paid(state, 10)).toBeCloseTo(hall.cost * price, 0)
    expect(paid(state, 10)).toBeLessThan(2 * paid(state, 5))
    expect(paid(state, 5)).toBeGreaterThan(4 * paid(state, 1) * 0.8)
  })

  it('takes half the time with a second crew, for more money', { tags: 'slow' }, () => {
    const state = permitted()
    const fast = unwrap(buildSections(state, 1, 2, 2))
    expect(site(fast).sections?.map((tick) => (tick - state.tick) / 20)).toEqual([
      hall.sectionDays / 2,
      hall.sectionDays,
    ])
    expect(cash(state) - cash(fast)).toBeCloseTo(2 * paid(state, 2))
    expect(buildSections(state, 1, 2, 3).ok).toBe(false)
    const ways = getFactoryView(state)?.sites[0]?.offers[0]?.ways ?? []
    expect(ways.map(({ crews }) => crews)).toEqual([1, 2])
  })

  it('starts with room for one line, however large it is', { tags: 'slow' }, () => {
    const state = permitted('cars')
    expect(buildSections(state, 1, 1).ok).toBe(false)
    const opened = runDays(unwrap(buildSections(state, 1, 3)), hall.sectionDays)
    expect(getSiteSlots(main(opened).factory, site(opened))).toBe(1)
  })

  it('costs upkeep for the land and for what stands on it', { tags: 'slow' }, () => {
    const start = unwrap(buildSections(permitted(), 1, 2))
    const upkeep = (state: GameState) => getFactoryCosts(main(state).factory).sites
    const one = upkeep(runDays(start, hall.sectionDays))
    const two = upkeep(runDays(start, 2 * hall.sectionDays))
    expect(one).toBeGreaterThan(hall.upkeepAnnual / 5)
    expect(two).toBeGreaterThan(one)
    expect(two).toBeLessThan(hall.upkeepAnnual / 2)
  })

  it('shows what each order costs and brings', { tags: 'slow' }, () => {
    const offers = getFactoryView(permitted())?.sites[0]?.offers ?? []
    expect(offers.map(({ count }) => count)).toEqual([1, 5, 10])
    for (const { profitAnnual, cost, lines } of offers) {
      expect(lines).toBeGreaterThan(0)
      expect(cost).toBeGreaterThan(0)
      expect(profitAnnual).toBeGreaterThan(0)
    }
  })

  it('leaves sites from older saves as they are', { tags: 'slow' }, () => {
    const start = unwrap(buildSections(permitted(), 1, 10))
    const old = (status: 'open' | 'building') => {
      const { area: _area, sections: _sections, ...rest } = site(start)
      const { id, company, factory } = main(start)
      const sites = [{ ...rest, status, permitTick: start.tick + 100 }]
      const changed = { ...company, factory: { ...factory, sites } }
      const loaded = parseSave(JSON.stringify({ ...start, companies: { ...start.companies, [id]: changed } }))
      if (!loaded) throw new Error('Not loaded')
      return loaded
    }
    expect(getBuiltArea(site(old('open')))).toBe(hall.area)
    expect(getBuiltArea(site(old('building')))).toBe(0)
    expect(getBuiltArea(site(runDays(old('building'), 6)))).toBe(hall.area)
  })
})

describe('a plant that grows by itself', () => {
  /** A busy hall with a few sections, a manager and money. */
  const start = (spending: number) => {
    let state = createTestFactory(5, {
      industryId: 'car-parts', lines: 8, tierId: 'hall', managerId: 'manager-raul', budget: 0,
    })
    const { id, company, factory } = main(state)
    // With enough experience for a much larger plant.
    const sites = factory.sites.map((site) => ({
      ...site,
      area: 2_000,
      sections: [],
      team: { ...site.team, manager: site.team.manager && { ...site.team.manager, level: 60 } },
    }))
    const demandAnnual = company.demandAnnual * 4
    state = {
      ...state,
      companies: { ...state.companies, [id]: { ...company, demandAnnual, factory: { ...factory, sites } } },
      accounts: { ...state.accounts, [id]: { ...state.accounts[id]!, cash: 3e7 } },
    }
    return spending > 0 ? unwrap(setLeaderSpending(state, 'home', spending)) : state
  }
  const planned = (state: GameState) => getPlannedArea(main(state).factory.sites[0]!)

  it('needs the permission of the player', () => {
    expect(planned(runDays(start(0), 100))).toBe(2_000)
  })

  it('orders buildings and lines while customers wait, and says why', () => {
    const later = runDays(start(0.5), 200)
    expect(planned(later)).toBeGreaterThan(2_000)
    expect(later.journal.some(({ label }) => label.includes('m² more'))).toBe(true)
    const home = getFactoryView(later)?.regions.find(({ isHome }) => isHome)
    expect(home?.managerSpending?.value).toBe(0.5)
    expect(home?.decided.length).toBeGreaterThan(0)
    const loaded = parseSave(JSON.stringify(later))
    expect(loaded && main(loaded).factory.regions).toEqual(main(later).factory.regions)
  })

  it('fills the empty space before it builds more', () => {
    const state = start(0.5)
    const { id, company, factory } = main(state)
    const sites = factory.sites.map((site) => ({ ...site, tierId: 'plant', area: 20_000 }))
    const roomy = {
      ...state,
      companies: { ...state.companies, [id]: { ...company, demandAnnual: company.revenueAnnual, factory: { ...factory, sites } } },
    }
    const later = runDays(roomy, 60)
    expect(planned(later)).toBe(20_000)
    expect(main(later).factory.sites[0]!.building.length + main(later).factory.sites[0]!.lines).toBeGreaterThan(8)
  })
})
