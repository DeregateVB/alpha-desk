import { describe, expect, test } from 'vitest'
import { FAR_AWAY_SKILL, AWAY_SKILL, LEADER_REACH } from '../src/data/config'
import { LEADER_GRADES, REGIONS } from '../src/data/regions'
import {
  applyForPermit,
  buyLines,
  dismissKeyPerson,
  learnKeySkill,
  buildSections,
  setLeaderSpending,
  setLeaderWish,
  type ActionResult,
} from '../src/engine/actions'
import { hireKeyPerson } from '../balance/grades'
import { getFactoryCosts, getMainCompany, getPlantLeadership } from '../src/engine/factory'
import { getFactoryView } from '../src/engine/factoryView'
import { getGradeId } from '../src/engine/candidates'
import { changeKeyPerson, getKeyPersonIn, getKeySalary, getPlantModifiers } from '../src/engine/keyPeople'
import { createTeam, getDutyHolder, getMainSite, getPlantLead } from '../src/engine/plants'
import { getLeaderSlot, getRegion, HOME_REGION, LED_REGIONS } from '../src/engine/regions'
import { migrateSave } from '../src/engine/save'
import { getSkillTree, getStages } from '../src/engine/skillTree'
import type { FactoryState, GameState } from '../src/types/game'
import { createTestFactory } from '../balance/setups'
import { runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const main = (state: GameState) => {
  const found = getMainCompany(state)
  if (!found) throw new Error('No company')
  return found
}
const siteOf = (state: GameState, siteId: number) => {
  const site = main(state).factory.sites.find(({ id }) => id === siteId)
  if (!site) throw new Error('No site')
  return site
}
const withFactory = (state: GameState, change: (factory: FactoryState) => FactoryState): GameState => {
  const { id, company, factory } = main(state)
  return { ...state, companies: { ...state.companies, [id]: { ...company, factory: change(factory) } } }
}

const [REGION] = LED_REGIONS
if (!REGION) throw new Error('No region')
const SLOT = getLeaderSlot(REGION)
const [WEAK, GOOD, BEST] = [LEADER_GRADES[0], LEADER_GRADES.at(-3), LEADER_GRADES.at(-1)]
if (!WEAK || !GOOD || !BEST) throw new Error('No leaders')

/** The main plant at home, and others in the first region with a leader. */
function start(plants = 1): GameState {
  const state = createTestFactory(5, {
    industryId: 'car-parts', lines: 20 + 40 * plants, tierId: 'hall', managerId: 'manager-ines', budget: 0,
  })
  const { id } = main(state)
  const account = state.accounts[id]
  if (!account) throw new Error('No account')
  const rich = { ...state, accounts: { ...state.accounts, [id]: { ...account, cash: 1e8 } } }
  return withFactory(rich, (factory) => ({
    ...factory,
    sites: Array.from({ length: plants + 1 }, (_, i) => ({
      ...siteOf(state, 1),
      id: i + 1,
      lines: i > 0 ? 40 : 20,
      ...(i > 0 && { team: createTeam(), regionId: REGION?.id }),
    })),
  }))
}
const withLeader = (state: GameState, personId = BEST?.id ?? '') => unwrap(hireKeyPerson(state, SLOT, personId))

describe('regions', () => {
  test('each has something good and something bad, and home changes nothing', () => {
    for (const { id, siteCostMult, permitTimeMult, modifiers } of REGIONS) {
      const good = siteCostMult < 1 || permitTimeMult < 1 || (modifiers.workMult ?? 1) > 1 || (modifiers.lineUpkeepMult ?? 1) < 1
      const bad = siteCostMult > 1 || permitTimeMult > 1 || (modifiers.workMult ?? 1) < 1
      expect([id, good, bad]).toEqual([id, id !== HOME_REGION.id, id !== HOME_REGION.id])
    }
  })

  test('decide what a site costs, how long the permit takes and what the plant is like', () => {
    const before = start(0)
    const cash = (state: GameState) => state.accounts[main(state).id]?.cash ?? 0
    const build = (regionId?: string) => {
      const applied = unwrap(applyForPermit(before, 'hall', regionId))
      const permitted = withFactory(applied, (factory) => ({
        ...factory,
        sites: factory.sites.map((site) => (site.id === 2 ? { ...site, status: 'permitted' } : site)),
      }))
      const built = unwrap(buildSections(permitted, 2, 10))
      const opened = withFactory(built, (factory) => ({
        ...factory,
        sites: factory.sites.map((site) => ({ ...site, status: 'open', area: 10_000 })),
      }))
      return { site: siteOf(applied, 2), paid: cash(permitted) - cash(opened), opened }
    }
    const home = build()
    const valley = build('old-valley')
    expect(getRegion(home.site)).toBe(HOME_REGION)
    expect(valley.paid).toBeLessThan(home.paid)
    expect(valley.site.permitTick).toBeGreaterThan(home.site.permitTick)
    const mods = getPlantModifiers(main(valley.opened).factory, siteOf(valley.opened, 2))
    expect(mods.workMult).toBeGreaterThan(1)
    expect(unwrap(buyLines(valley.opened, 2, 1))).toBeDefined()
    expect(applyForPermit(before, 'hall', 'atlantis').ok).toBe(false)
  })
})

describe('leaders', () => {
  test('need a plant in their region, and there is none at home', () => {
    expect(hireKeyPerson(start(0), SLOT, BEST.id).ok).toBe(false)
    expect(hireKeyPerson(start(), getLeaderSlot(HOME_REGION), BEST.id).ok).toBe(false)
  })

  test('look after plants better than people from another region, unless they are weak', () => {
    const alone = start()
    expect(getPlantLead(main(alone).factory, siteOf(alone, 2))).toMatchObject({
      how: 'away',
      skill: expect.closeTo((siteOf(alone, 1).team.manager?.skill ?? NaN) * AWAY_SKILL * FAR_AWAY_SKILL),
    })
    const led = withLeader(alone)
    const leader = getKeyPersonIn(main(led).factory, SLOT)
    expect(getPlantLead(main(led).factory, siteOf(led, 2))).toMatchObject({
      how: 'region',
      skill: (leader?.skill ?? NaN) * LEADER_REACH,
    })
    expect(getDutyHolder(main(led).factory, siteOf(led, 2), 'leadership')?.how).toBe('region')
    expect(getPlantLead(main(led).factory, siteOf(led, 1))?.how).toBe('job')
    const weak = withLeader(alone, WEAK.id)
    expect(getPlantLead(main(weak).factory, siteOf(weak, 2))?.how).toBe('away')
    expect(getFactoryCosts(main(led).factory).leaders).toBe(leader && getKeySalary(leader))
  })

  test('hire teams by themselves, and leave the main plant and people who are there alone', () => {
    const led = withLeader(start(2), GOOD.id)
    const later = runDays(led, 65)
    const { factory } = main(later)
    expect(getMainSite(factory)?.id).toBe(1)
    expect(Object.keys(siteOf(later, 1).team.keyPeople)).toHaveLength(0)
    expect(siteOf(later, 1).team.manager?.id).toBe(siteOf(led, 1).team.manager?.id)
    const { team } = siteOf(later, 2)
    expect(team.manager).not.toBeNull()
    expect(team.manager?.skillPlan.length).toBeGreaterThan(0)
    expect(later.journal.some(({ kind }) => kind === 'leaderHired')).toBe(true)
    const again = runDays(later, 40)
    expect(siteOf(again, 2).team.manager?.id).toBe(team.manager?.id)
    // Without a leader nobody hires.
    expect(siteOf(runDays(start(2), 65), 2).team.manager).toBeNull()
  })

  test('learn at work, and what they learn counts only in their region', () => {
    const led = withLeader(start())
    const day = runDays(led, 3)
    expect(getKeyPersonIn(main(day).factory, SLOT)?.xp).toBeGreaterThan(0)
    const branch = getSkillTree('leader').branches[1]
    if (!branch) throw new Error('No branch')
    let taught = withFactory(led, (factory) => changeKeyPerson(factory, SLOT, (person) => ({ ...person, level: 20 })))
    for (const _stage of getStages(branch)) taught = unwrap(learnKeySkill(taught, SLOT, branch.id))
    const at = (state: GameState, id: number) => getPlantLeadership(main(state).factory, siteOf(state, id))
    expect(at(taught, 2)).toBeGreaterThan(at(led, 2))
    expect(at(taught, 1)).toBe(at(led, 1))
  })

  test('never change the market, and survive a save', () => {
    const led = runDays(withLeader(start(2)), 35)
    const loaded = migrateSave(JSON.parse(JSON.stringify(led)))
    expect(loaded && main(loaded).factory.regions).toEqual(main(led).factory.regions)
    expect(loaded && siteOf(loaded, 2).regionId).toBe(REGION.id)
    const old = withFactory(led, ({ regions: _regions, ...factory }) => factory as FactoryState)
    expect(main(migrateSave(JSON.parse(JSON.stringify(old))) ?? led).factory.regions).toEqual({})
    // Plants in a region that is gone stand at home.
    const gone = migrateSave(JSON.parse(JSON.stringify(led).replaceAll(REGION.id, 'atlantis'))) ?? led
    expect(getRegion(siteOf(gone, 2))).toBe(HOME_REGION)
    expect(getFactoryView(runDays(gone, 3))?.plants).toHaveLength(3)
    const without = unwrap(dismissKeyPerson(led, SLOT))
    expect(getKeyPersonIn(main(without).factory, SLOT)).toBeUndefined()
  })

  test('buy lines with the share of the cash that they may spend', () => {
    const hungry = (state: GameState) => {
      const { id, company } = main(state)
      return { ...state, companies: { ...state.companies, [id]: { ...company, demandAnnual: company.demandAnnual * 3 } } }
    }
    const withLines = (lines: number) =>
      withFactory(start(2), (factory) => ({
        ...factory,
        sites: factory.sites.map((site) => ({ ...site, tierId: 'plant', lines: site.id === 1 ? site.lines : lines })),
      }))
    const led = hungry(withLeader(withLines(5)))
    const count = (state: GameState) =>
      main(state).factory.sites.reduce((sum, { lines, building }) => sum + lines + building.length, 0)
    const grown = runDays(led, 2)
    expect(count(grown)).toBeGreaterThan(count(led))
    expect(grown.journal.find(({ kind }) => kind === 'leaderBuilt')?.label).toContain('"')
    expect(siteOf(grown, 1).building).toHaveLength(0)
    // Where there are many already, another line costs far more than it brings.
    const full = hungry(withLeader(withLines(40)))
    expect(count(runDays(full, 2))).toBe(count(full))
    const stopped = unwrap(setLeaderSpending(led, REGION.id, 0))
    expect(count(runDays(stopped, 2))).toBe(count(led))
    expect(setLeaderSpending(led, REGION.id, 0.33).ok).toBe(false)
  })

  test('hear what the player asks for, and remember it in a save', () => {
    const led = withLeader(start(2))
    expect(setLeaderWish(start(2), REGION.id, 'grow').ok).toBe(false)
    expect(setLeaderWish(led, HOME_REGION.id, 'grow').ok).toBe(false)
    expect(setLeaderWish(led, REGION.id, 'fly').ok).toBe(false)
    const asked = runDays(unwrap(setLeaderWish(led, REGION.id, 'grow')), 2)
    const { mind } = getKeyPersonIn(main(asked).factory, SLOT) ?? {}
    expect(mind?.wishId).toBe('grow')
    const loaded = migrateSave(JSON.parse(JSON.stringify(asked)))
    expect(loaded && getKeyPersonIn(main(loaded).factory, SLOT)?.mind).toEqual(mind)
  })

  test('are shown with what they decided', () => {
    const view = getFactoryView(runDays(withLeader(start(2), GOOD.id), 65))
    const region = view?.regions.find(({ id }) => id === REGION.id)
    expect(getGradeId(region?.leaderSeat?.person?.id ?? '')).toBe(GOOD.id)
    expect(region?.decided.length).toBeGreaterThan(0)
    expect(view?.regions[0]?.leaderSeat).toBeNull()
  })
})
