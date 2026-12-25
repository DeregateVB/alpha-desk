import { describe, expect, test } from 'vitest'
import { TRADER_CANDIDATES } from '../src/data/traders'
import { FIND_OPEN_DAYS, GEM_FIRM_SHARE, GEM_TALK_DAYS, GEM_TRADER_SHARE, TICKS_PER_DAY } from '../src/data/config'
import { getTraderBudget } from '../src/engine/desk/trader'
import { runGems } from '../src/engine/gemStage'
import { getMarket } from '../src/engine/listings'
import { migrateSave } from '../src/engine/save'
import { runScouting } from '../src/engine/scouting'
import { getScoutingView } from '../src/engine/scoutingView'
import { createStaffMember } from '../src/engine/staffMember'
import { getStakesWorth, updateStakes } from '../src/engine/stakes'
import { createInitialState } from '../src/engine/state'
import { goPublic } from '../src/engine/stockMarket'
import { getAccountWorth } from '../src/engine/worth'
import type { Find, GameState, StaffMember } from '../src/types/game'
import { runDays } from './helpers'

const start = runDays(createInitialState(1), 40)
const world: GameState = { ...start, accounts: { ...start.accounts, firm: { ...start.accounts.firm, cash: 200_000 } } }

function createTrader(id: string, skill: number, traits: string[] = []): StaffMember {
  const [model] = TRADER_CANDIDATES
  if (!model) throw new Error('No trader')
  const skills = Object.fromEntries(Object.keys(model.skills).map((key) => [key, skill]))
  const member = createStaffMember({ ...model, id, name: id, skills, traits })
  return { ...member, morale: 1, assignment: { scope: 'macro' } }
}

/** Every company that an analyst could bring, as an offer of the same skill. */
function createFinds(): Find[] {
  const finds: Find[] = []
  const analyst = { ...createTrader('analyst', 60), role: 'analyst' as const, skills: { research: 60, valuation: 60 } }
  for (let seed = 1; seed <= 60; seed++) {
    const scouting = { ...world.scouting, rngState: seed * 7919, searches: { analyst: 0 } }
    finds.push(...runScouting({ ...world, staff: [analyst], scouting }).scouting.finds)
  }
  return finds
}
const finds = createFinds()

const offerTo = (staff: StaffMember[], find: Find, seed = 1): GameState =>
  runGems({
    ...world,
    tick: find.foundTick + GEM_TALK_DAYS * TICKS_PER_DAY,
    staff,
    scouting: { ...world.scouting, rngState: seed * 104_729, finds: [find] },
  })

const countBuys = (trader: StaffMember): number =>
  finds.filter((find, i) => offerTo([trader], find, i + 1).stakes.length > 0).length

describe('traders and hidden gems', () => {
  test('a trader buys by their own decision, within limits, and the player sees why', () => {
    const trader = createTrader('Ann', 80)
    const bought = finds.map((find) => offerTo([trader], find)).find(({ stakes }) => stakes.length > 0)
    if (!bought) throw new Error('Nobody bought')
    const [stake] = bought.stakes
    expect(stake?.keeper).toMatchObject({ id: 'Ann', name: 'Ann' })
    expect(stake!.paid).toBeLessThanOrEqual(getTraderBudget({ ...world, staff: [trader] }, trader).limit * GEM_TRADER_SHARE)
    expect(getStakesWorth(bought, 'firm')).toBeLessThanOrEqual(getAccountWorth(world, world.accounts.firm) * GEM_FIRM_SHARE)
    expect(bought.journal[0]?.kind).toBe('gemBought')
    expect(bought.scouting.finds).toHaveLength(0)
    expect(getScoutingView(bought).stakes[0]).toMatchObject({ keeper: { name: 'Ann' }, canSell: false })
    expect(migrateSave(JSON.parse(JSON.stringify(bought)))?.stakes).toEqual(bought.stakes)
  })

  test('a taste for small companies counts, but bans nobody', () => {
    const loves = countBuys(createTrader('a', 40, ['small-is-beautiful']))
    const avoids = countBuys(createTrader('a', 40, ['household-names']))
    expect(loves).toBeGreaterThan(avoids)
    expect(avoids).toBeGreaterThan(0)
    expect(loves).toBeLessThan(finds.length)
  })

  test('whoever said no is remembered, and somebody else is asked next', () => {
    const [ann, bob] = [createTrader('Ann', 5), createTrader('Bob', 5)]
    const refused = finds.map((find, i) => offerTo([ann], find, i + 1)).find(({ scouting }) => scouting.finds.length > 0)
    if (!refused) throw new Error('Nobody said no')
    expect(refused.scouting.finds[0]?.refused).toEqual([{ id: 'Ann', name: 'Ann' }])
    const later = runGems({ ...refused, staff: [ann, bob], tick: refused.tick + GEM_TALK_DAYS * TICKS_PER_DAY })
    const asked = later.stakes[0]?.keeper?.id ?? later.scouting.finds[0]?.refused[1]?.id
    expect(asked).toBe('Bob')
  })

  test('without a trader nothing is bought, and the offer ends by itself', () => {
    const [find] = finds
    expect(offerTo([], find!).stakes).toHaveLength(0)
    const late = { ...world, tick: find!.foundTick + FIND_OPEN_DAYS * TICKS_PER_DAY, scouting: { ...world.scouting, finds: [find!] } }
    expect(runScouting(late).scouting.finds).toHaveLength(0)
  })

  test('a trader takes over a stake of an older save, sells it when the firm needs money, or gets its shares', () => {
    const find = finds[0]!
    const stake = { companyId: find.companyId, name: 'Old', accountId: 'firm' as const, share: 0.01, paid: 100, boughtTick: 0, foundBy: null, history: [] }
    const old: GameState = { ...world, staff: [createTrader('Ann', 50)], stakes: [stake] }
    const taken = runGems(old)
    expect(taken.stakes[0]?.keeper).toMatchObject({ id: 'Ann', estimate: null })

    const { firm } = taken.accounts
    const poor = runGems({ ...taken, accounts: { ...taken.accounts, firm: { ...firm, upkeep: { ...firm.upkeep, unpaid: 50 } } } })
    expect(poor.stakes).toHaveLength(0)
    expect(poor.accounts.firm.cash).toBeGreaterThan(firm.cash)

    const listed = goPublic(taken, find.companyId)
    if (!listed.ok) throw new Error(listed.error)
    const shares = updateStakes(listed.state)
    expect(getMarket(shares).byId.has(find.companyId)).toBe(true)
    expect(shares.desk.positions).toMatchObject([{ traderId: 'Ann', assetId: find.companyId, costBasis: 100 }])
  })
})
