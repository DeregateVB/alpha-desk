import { hireModel } from '../balance/grades'
import { describe, expect, it } from 'vitest'
import { createTestFactory, unwrap, withCash } from '../balance/setups'
import { AFK_BRIEFING_SECONDS, AFK_PACE_DAYS, TICKS_PER_DAY } from '../src/data/config'
import { applyForMine, applyForPermit, buyAsset, buyLines, endAfk, startAfk } from '../src/engine/actions'
import { getAfkIncome } from '../src/engine/afk'
import { getBriefingView } from '../src/engine/briefingView'
import { getMainCompany } from '../src/engine/factory'
import { getKeyPersonIn, MANAGER_SLOT } from '../src/engine/keyPeople'
import { getJobSeekers } from '../src/engine/recruits'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import type { GameState } from '../src/types/game'
import { runDays } from './helpers'
import saveV4 from './save-v4.json'

const HOUR = 3600

const factoryGame = withCash(
  createTestFactory(3, { industryId: 'car-parts', lines: 2, tierId: 'workshop', managerId: 'manager-omar', budget: 0 }),
  1_000_000,
)
const trader = getJobSeekers(factoryGame).find(({ person }) => person.role === 'trader')?.person
if (!trader) throw new Error('No trader to hire')
const game = runDays(unwrap(buyAsset(unwrap(hireModel(factoryGame, trader.id)), 'adx', 'max')), 252)
const away = unwrap(startAfk(game))
const main = (state: GameState) => {
  const found = getMainCompany(state)
  if (!found) throw new Error('No company')
  return found
}

const withPace = (state: GameState, perDay: number): GameState => ({
  ...state,
  afk: { ...state.afk, pace: { [trader.id]: { accountId: 'firm', total: 0, perDay } } },
})

describe('what stands still', () => {
  const later = runDays(away, 2 * HOUR)

  it('keeps the world as it was, and so everything that could end', () => {
    for (const key of ['tick', 'assets', 'goods', 'events', 'macro', 'reports', 'desk', 'recruits', 'rngState', 'automation'] as const) {
      expect(later[key]).toEqual(away[key])
    }
    expect(Object.keys(later.companies)).toEqual(Object.keys(away.companies))
    expect(main(later).company.revenueAnnual).toBe(main(away).company.revenueAnnual)
  })

  it('tires nobody and makes nobody unhappy', () => {
    expect(later.staff[0]?.burnout).toBe(away.staff[0]?.burnout)
    expect(later.staff[0]?.morale).toBe(away.staff[0]?.morale)
  })

  it('lets people learn', () => {
    expect(later.staff[0]?.level).toBeGreaterThan(away.staff[0]?.level ?? 0)
    expect(getKeyPersonIn(main(later).factory, MANAGER_SLOT)?.level).toBeGreaterThan(
      getKeyPersonIn(main(away).factory, MANAGER_SLOT)?.level ?? 0,
    )
  })
})

describe('income', () => {
  it('never takes money away, however bad things are', () => {
    const { firm } = away.accounts
    const broke: GameState = {
      ...withPace(away, -5_000),
      accounts: { ...away.accounts, firm: { ...firm, cash: 0, holdings: {}, upkeep: { ...firm.upkeep, unpaid: 50 } } },
    }
    const later = runDays(broke, 100)
    expect(getAfkIncome(broke).firm).toBe(0)
    expect(later.accounts.firm).toEqual(broke.accounts.firm)
    expect(later.afk.run?.earned.firm).toBeUndefined()
  })

  it('pays each account its own money', () => {
    const later = runDays(withPace(away, 1_000), 10)
    const earned = later.afk.run?.earned ?? {}
    expect(earned.firm).toBeGreaterThan(0)
    expect(earned[main(away).id]).toBeGreaterThan(0)
    for (const [id, amount] of Object.entries(earned)) {
      expect((later.accounts[id]?.cash ?? 0) - (away.accounts[id]?.cash ?? 0)).toBeCloseTo(amount, 2)
    }
  })

  it('takes long to believe a lucky trade, and forgets who left', () => {
    const [member] = game.staff
    if (!member) throw new Error('No trader')
    const lucky: GameState = {
      ...game,
      staff: [{ ...member, resting: true, record: { ...member.record, grossAlpha: member.record.grossAlpha + 100_000 } }],
    }
    const before = game.afk.pace[trader.id]?.perDay ?? 0
    const gained = (runDays(lucky, 1).afk.pace[trader.id]?.perDay ?? 0) - before
    expect(gained).toBeGreaterThan(0)
    expect(gained).toBeLessThanOrEqual(100_000 / AFK_PACE_DAYS + 1)
    expect(runDays({ ...game, staff: [] }, 1).afk.pace).toEqual({})
  })
})

describe('buildings', () => {
  it('come closer but wait for the player to arrive', () => {
    let state = unwrap(applyForPermit({ ...game, accounts: { ...game.accounts, [main(game).id]: { ...game.accounts.firm, id: main(game).id, cash: 50_000_000 } } }, 'workshop'))
    state = unwrap(applyForMine(state, 'farm'))
    const site = main(state).factory.sites[0]
    if (!site) throw new Error('No site')
    state = unwrap(buyLines(state, site.id, 1))
    const later = runDays(unwrap(startAfk(state)), HOUR)
    expect(main(later).factory.sites.map(({ status }) => status)).toEqual(['open', 'applied'])
    const back = runDays(unwrap(endAfk(later)), 1)
    expect(main(back).factory.sites[1]?.status).toBe('permitted')
    expect(main(back).factory.sites[0]?.lines).toBe(site.lines + 1)
    expect(back.journal.filter(({ kind }) => kind === 'permitGranted')).toHaveLength(2)
  })
})

describe('start and end', () => {
  it('starts only once, and lets a paused game go on', () => {
    expect(startAfk(away).ok).toBe(false)
    expect(endAfk(game).ok).toBe(false)
    expect(unwrap(startAfk({ ...game, speed: 0 })).speed).toBe(1)
  })

  it('tells what happened, but not after a moment', () => {
    expect(unwrap(endAfk(runDays(away, AFK_BRIEFING_SECONDS - 1))).briefing.isOpen).toBe(false)
    const back = unwrap(endAfk(runDays(away, HOUR)))
    expect(back.afk.run).toBeNull()
    // A trader's memory of a big win may be told before it.
    expect(getBriefingView(back, 'firm')?.highlights.map(({ text }) => text).join('\n')).toContain('AFK for 1 h 0 min')
    expect(runDays(back, 1).tick).toBe(away.tick + TICKS_PER_DAY)
  })

  it('goes on after loading, and an old save starts without it', () => {
    const later = runDays(away, 30)
    expect(migrateSave(JSON.parse(JSON.stringify(later)))?.afk).toEqual(later.afk)
    expect(migrateSave(saveV4)?.afk).toEqual({ run: null, pace: {} })
    const broken = { ...createInitialState(1), afk: { run: { earned: 3, ticks: 'x' }, pace: [7] } }
    expect(migrateSave(JSON.parse(JSON.stringify(broken)))?.afk).toEqual({
      run: { ticks: 0, seconds: 0, earned: {} },
      pace: {},
    })
  })
})
