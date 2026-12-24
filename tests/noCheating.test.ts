import { expect, test } from 'vitest'
import { createTestPerson, unwrap, withCash } from '../balance/setups'
import { TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { assignStaff, listOwnCompany, setContractLimit } from '../src/engine/actions'
import { startEvent } from '../src/engine/events'
import { getControl } from '../src/engine/ownership'
import { runTick } from '../src/engine/tick'
import type { GameState } from '../src/types/game'
import { withCompany } from './helpers'

/**
 * Peter's rule: no cheating. People trade the stock of the player's company because it is
 * a sensible thing to do, and never because the code is on its side.
 */

const ID = 'own-0'

/** The same world, in which the company belongs to somebody else. */
function withStranger(state: GameState): GameState {
  const company = state.companies[ID]
  if (!company) throw new Error('No company')
  return { ...state, companies: { ...state.companies, [ID]: { ...company, ownerId: null } } }
}

/** Everything that the trading side and investors decide or work out. */
const getTrading = ({ accounts, staff, desk, focus, assets, reports, risk, tips, automation, fund }: GameState) => ({
  firm: accounts.firm, staff, desk, focus, assets, reports, risk, tips, automation, fund,
})

function createFirm(): GameState {
  // A stranger has nobody who signs contracts for them, so the player signs none here either.
  const listed = unwrap(setContractLimit(unwrap(listOwnCompany(withCompany(), 0.25)), null))
  // The first two pairs know only this stock, so that it is traded for sure. The others may find it by themselves.
  const people = [15, 45, 75, 95].flatMap((skill) => {
    const trader = { ...createTestPerson('trader', skill), id: `trader-${skill}` }
    const analyst = { ...createTestPerson('analyst', skill), id: `analyst-${skill}` }
    return [trader, analyst]
  })
  const team = [...people, createTestPerson('riskOfficer', 60)]
  const state = withCash({ ...listed, staff: team }, 2_000_000)
  return people.reduce(
    (next, { id }, i) =>
      i < 4 ? unwrap(assignStaff(next, id, { scope: 'ticker', assetId: ID })) : next,
    state,
  )
}

test('people and prices treat the own company exactly like that of a stranger', { tags: 'slow', timeout: 120_000 }, () => {
  // Without news, the slow traders may never touch a stock that is worth its price.
  let state = startEvent(createFirm(), 'takeover-bid', { reach: 'company', assetId: ID })
  let trades = 0
  for (let day = 0; day < 300; day++) {
    // The tick that ends a market day is the one in which everybody decides.
    for (let i = 1; i < TICKS_PER_DAY; i++) state = runTick(state, TICK_DT)
    const stranger = withStranger(state)
    expect(getControl(stranger.companies, ID)).toBe('other')
    const next = runTick(state, TICK_DT)
    expect(getTrading(runTick(stranger, TICK_DT))).toEqual(getTrading(next))
    trades += next.desk.trades.filter(({ assetId, tick }) => assetId === ID && tick === next.tick).length
    state = next
  }
  expect(trades).toBeGreaterThan(5)
})
