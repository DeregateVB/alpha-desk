import { describe, expect, test } from 'vitest'
import {
  FIND_OPEN_DAYS,
  MAX_STAKE_OF_WORTH,
  SCOUT_INTERVAL_DAYS,
  STAKE_SALE_COST,
  TICKS_PER_DAY,
} from '../src/data/config'
import { ANALYST_CANDIDATES } from '../src/data/analysts'
import { declineFind, investInFind, sellStake } from '../src/engine/actions'
import { getDemand } from '../src/engine/growth'
import { getMarket } from '../src/engine/listings'
import { migrateSave } from '../src/engine/save'
import { getStakeOptions, lookAhead, runScouting } from '../src/engine/scouting'
import { getScoutingView } from '../src/engine/scoutingView'
import { createStaffMember } from '../src/engine/staffMember'
import { getAskedPrice, getPrivateWorth, getStakeWorth, updateStakes } from '../src/engine/stakes'
import { createInitialState } from '../src/engine/state'
import { closeCompany, goPublic } from '../src/engine/stockMarket'
import type { ActionResult } from '../src/engine/actions'
import type { Find, GameState, StaffAssignment, StaffMember } from '../src/types/game'
import { runDays } from './helpers'
import { getAccountWorth } from '../src/engine/worth'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

function createAnalyst(skill: number, assignment: StaffAssignment = { scope: 'macro' }): StaffMember {
  const [model] = ANALYST_CANDIDATES
  if (!model) throw new Error('No analyst')
  const skills = { research: skill, valuation: skill, macroModeling: skill, quantResearch: skill }
  // At full morale, so that the skill counts as it is.
  return { ...createStaffMember({ ...model, skills }), morale: 1, assignment }
}

/** The analyst is done looking around on this day. */
function search(state: GameState, analyst: StaffMember): Find | undefined {
  const { scouting } = state
  const ready = { ...scouting, searches: { [analyst.id]: 0 } }
  return runScouting({ ...state, staff: [analyst], scouting: ready }).scouting.finds[0]
}

const world = runDays(createInitialState(1), 40)

/** A sound company in the background, offered by an analyst. */
function createOffer(): { state: GameState; find: Find } {
  const find = search(world, createAnalyst(99))
  if (!find) throw new Error('Nothing found')
  return { state: { ...world, scouting: { ...world.scouting, finds: [find] } }, find }
}

function invest(): { state: GameState; companyId: string; paid: number } {
  const { state, find } = createOffer()
  const amount = getStakeOptions(state, find).at(-1)?.amount ?? 0
  return { state: unwrap(investInFind(state, find.id, amount)), companyId: find.companyId, paid: amount }
}

describe('looking around', () => {
  test('better analysts bring better companies, and weak ones often bring losers', () => {
    const readDemand = getDemand(world)
    const judge = (skill: number) => {
      const results: { outcome: number }[] = []
      for (let seed = 1; seed <= 60; seed++) {
        const scouting = { ...world.scouting, rngState: seed * 7919 }
        const find = search({ ...world, scouting }, createAnalyst(skill))
        const company = find && world.companies[find.companyId]
        if (!find || !company) continue
        const { companyId, asked } = find
        results.push({ outcome: lookAhead(world, companyId, company, readDemand) / asked })
      }
      const average = (read: (result: (typeof results)[number]) => number) =>
        results.reduce((sum, result) => sum + read(result), 0) / results.length
      return {
        outcome: average((r) => r.outcome),
        losers: average((r) => (r.outcome < 1 ? 1 : 0)),
      }
    }
    const [weak, solid, best] = [judge(5), judge(50), judge(95)]
    expect(best.outcome).toBeGreaterThan(solid.outcome)
    expect(solid.outcome).toBeGreaterThan(weak.outcome)
    expect(weak.losers).toBeGreaterThan(0.3)
    expect(best.losers).toBeLessThan(0.05)
  })

  test('brings only companies that nobody knows, from the own sector', () => {
    const { byId } = getMarket(world)
    const sectors = new Set<string>()
    for (const { sector } of getMarket(world).stocks) sectors.add(sector)
    for (const sector of sectors) {
      const find = search(world, createAnalyst(99, { scope: 'sector', sector }))
      if (!find) continue
      expect(byId.has(find.companyId)).toBe(false)
      expect(getPrivateWorth(world, world.companies[find.companyId]!)).toBeLessThanOrEqual(find.asked)
    }
    const [stock] = getMarket(world).stocks
    expect(search(world, createAnalyst(99, { scope: 'ticker', assetId: stock!.id }))).toBeUndefined()
    expect(search(world, { ...createAnalyst(99), accountId: 'fund' })).toBeUndefined()
  })

  test('takes its time, waits for an answer, and never changes the market', { tags: 'slow' }, () => {
    const staffed = { ...world, staff: [createAnalyst(90)] }
    const later = runDays(staffed, Math.round(SCOUT_INTERVAL_DAYS * 1.3))
    expect(runDays(staffed, 60).scouting.finds).toHaveLength(0)
    expect(later.journal.some(({ kind }) => kind === 'gemFound')).toBe(true)
    expect(later.rngState).toBe(runDays(world, Math.round(SCOUT_INTERVAL_DAYS * 1.3)).rngState)

    const { state, find } = createOffer()
    expect(find.endTick - state.tick).toBe(FIND_OPEN_DAYS * TICKS_PER_DAY)
    expect(runScouting({ ...state, tick: find.endTick }).scouting.finds).toHaveLength(0)
  })

  test('a company that was turned down does not come back', () => {
    const { state, find } = createOffer()
    const declined = unwrap(declineFind(state, find.id))
    expect(declined.scouting.finds).toHaveLength(0)
    for (let seed = 1; seed <= 20; seed++) {
      const scouting = { ...declined.scouting, rngState: seed * 7919 }
      const next = search({ ...declined, scouting }, createAnalyst(99))
      expect(next?.companyId).not.toBe(find.companyId)
    }
  })
})

describe('stakes', () => {
  test('buying one moves money and nothing else', () => {
    const { state, find } = createOffer()
    const after = invest()
    expect(after.state.accounts.firm.cash).toBeCloseTo(state.accounts.firm.cash - after.paid)
    expect(after.paid).toBeLessThanOrEqual(getAccountWorth(state, state.accounts.firm) * MAX_STAKE_OF_WORTH)
    expect(after.state.companies).toBe(state.companies)
    expect(after.state.stakes[0]).toMatchObject({ companyId: find.companyId, share: after.paid / find.asked })
    expect(getAccountWorth(after.state, after.state.accounts.firm)).toBeLessThan(
      getAccountWorth(state, state.accounts.firm),
    )
  })

  test('bad amounts and old offers are refused', () => {
    const { state, find } = createOffer()
    for (const amount of [0, -5, Number.NaN, 1, 15_000, 1e9]) {
      expect(investInFind(state, find.id, amount).ok).toBe(false)
    }
    expect(investInFind(state, 99, 500).ok).toBe(false)
    expect(declineFind(state, 99).ok).toBe(false)
    expect(sellStake(state, find.companyId).ok).toBe(false)
  })

  test('buying and selling at once always costs money', () => {
    const { state, companyId, paid } = invest()
    const [stake] = state.stakes
    const sold = unwrap(sellStake(state, companyId))
    const received = sold.accounts.firm.cash - state.accounts.firm.cash
    expect(received).toBeCloseTo(getStakeWorth(state, stake!) * (1 - STAKE_SALE_COST))
    expect(received).toBeLessThan(paid)
    expect(sold.stakes).toHaveLength(0)
  })

  test('the owners never ask less than the company is worth', () => {
    for (const company of Object.values(world.companies)) {
      expect(getAskedPrice(world, company, 0)).toBeGreaterThanOrEqual(getPrivateWorth(world, company))
    }
  })

  test('turns into normal shares when the company goes public', () => {
    const { state, companyId, paid } = invest()
    const [stake] = state.stakes
    const listed = updateStakes(unwrap(goPublic(state, companyId)))
    const def = getMarket(listed).byId.get(companyId)
    if (def?.kind !== 'stock') throw new Error('Not listed')
    expect(listed.stakes).toHaveLength(0)
    expect(listed.accounts.firm.holdings[companyId]).toEqual({
      shares: stake!.share * def.company.sharesOutstanding,
      costBasis: paid,
    })
    expect(listed.accounts.firm.cash).toBe(state.accounts.firm.cash)
  })

  test('is lost when the company closes, and the player hears about it', () => {
    const { state, companyId, paid } = invest()
    const closed = updateStakes(closeCompany(state, companyId))
    expect(closed.stakes).toHaveLength(0)
    expect(closed.accounts.firm.stats.realizedPnl).toBeCloseTo(-paid)
    expect(closed.journal[0]?.kind).toBe('stakeLost')
  })
})

test('a save keeps finds and stakes, and drops broken ones', () => {
  const { state } = invest()
  const { find } = createOffer()
  const full = { ...state, scouting: { ...state.scouting, nextId: 2, finds: [find] } }
  expect(migrateSave(JSON.parse(JSON.stringify(full)))).toEqual(full)

  const { scouting: _scouting, stakes: _stakes, ...old } = full
  const loaded = migrateSave(JSON.parse(JSON.stringify(old)))
  expect(loaded?.stakes).toEqual([])
  expect(loaded?.scouting.finds).toEqual([])

  const broken = {
    ...full,
    scouting: { ...full.scouting, finds: [{ ...find, companyId: 'gone' }, 7], declined: [3, 'gone'] },
    stakes: [{ companyId: find.companyId, share: 'half' }, null],
  }
  const cleaned = migrateSave(JSON.parse(JSON.stringify(broken)))
  expect(cleaned?.scouting).toMatchObject({ finds: [], declined: [] })
  expect(cleaned?.stakes).toEqual([])
})

test('the page never tells how good a company really is', () => {
  const { state } = createOffer()
  const [view] = getScoutingView(state).finds
  expect(view?.options.length).toBeGreaterThan(0)
  expect(Object.keys(view ?? {})).not.toContain('outcome')
  expect(getScoutingView(world).finds).toEqual([])
})
