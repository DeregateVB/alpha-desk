import { describe, expect, it } from 'vitest'
import { SITE_TIERS } from '../src/data/sites'
import { BUILDING_MATERIALS } from '../src/data/construction'
import { GOODS_BY_ID } from '../src/data/goods'
import { MANAGER_CANDIDATES } from '../src/data/managers'
import { REGIONS } from '../src/data/regions'
import { applyForPermit, buildSite, foundCompany } from '../src/engine/actions'
import {
  getBuildingPrice,
  getLineBuildDays,
  getSiteBuildDays,
  getSiteCost,
} from '../src/engine/construction'
import { getMainCompany, getSiteBranch } from '../src/engine/factory'
import { getFactoryView } from '../src/engine/factoryView'
import { createKeyPerson } from '../src/engine/keyPeople'
import { parseSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import type { FactoryState, GameState, GoodState, KeyPerson } from '../src/types/game'
import { unwrap } from '../balance/setups'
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
const cost = (state: GameState) => getSiteCost(state, main(state), workshop, home!)
const days = (state: GameState) => getSiteBuildDays(state, main(state), workshop)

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
    expect(days(state)).toBe(workshop.buildDays)
    expect(days(scarce)).toBeGreaterThan(workshop.buildDays * 1.5)
    expect(days(scarce)).toBeLessThan(workshop.buildDays * 3)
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
    expect(days(scarce)).toBe(workshop.buildDays)
  })

  it('goes faster with a manager who learned it', () => {
    const state = found()
    const { factory } = main(state)
    const [person] = MANAGER_CANDIDATES
    if (!person) throw new Error('Nobody to hire')
    const manager = { ...createKeyPerson(person, 'manager'), perks: ['manager-ready-to-grow'] }
    const staffed = withLine(factory, manager)
    const [site] = staffed.sites
    if (!site) throw new Error('No site')
    const branch = getSiteBranch(staffed, site)
    expect(getSiteBuildDays(state, { ...main(state), factory: staffed }, workshop)).toBe(16)
    expect(getLineBuildDays(staffed, branch)).toBeLessThan(branch.line.buildDays)
  })

  it('survives a reload while the work goes on, and then opens', () => {
    const permitted = runDays(unwrap(applyForPermit(found(), 'workshop')), 15)
    const building = unwrap(buildSite(permitted, 1))
    const loaded = parseSave(JSON.stringify(building))
    if (!loaded) throw new Error('Not loaded')
    expect(main(loaded).factory.sites[0]?.status).toBe('building')
    expect(getFactoryView(loaded)?.sites[0]?.daysLeft).toBeGreaterThan(0)
    expect(main(runDays(loaded, workshop.buildDays - 1)).factory.sites[0]?.status).toBe('building')
    expect(main(runDays(loaded, workshop.buildDays)).factory.sites[0]?.status).toBe('open')
  })
})
