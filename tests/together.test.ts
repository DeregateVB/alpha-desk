import { describe, expect, it, vi } from 'vitest'
import {
  buyGear,
  fillPosts,
  fillKeyPosts,
  giveExtraMoney,
  growFactory,
  hireFactoryManager,
  hirePeople,
  investInFinds,
  listCompany,
  openHedgeFund,
  ownLogistics,
  ownMine,
  planSkills,
  saveForOffice,
  serveClients,
  signContracts,
  spendOnName,
  staffFund,
  takeOver,
  withHabits,
} from '../balance/players'
import { withCash } from '../balance/setups'
import { RULE_TEMPLATES } from '../src/data/automation'
import { DAYS_PER_YEAR } from '../src/data/config'
import { addAutomationRule, foundCompany } from '../src/engine/actions'
import { ETFS } from '../src/data/assets'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import type { GameState } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'
import saveV4 from './save-v4.json'

/** Every system at once. The other tests look at one system each. */

const useEverything = withHabits(
  planSkills,
  fillPosts(3, 0.25),
  hirePeople(0.25),
  saveForOffice(0.3),
  buyGear(0.1),
  openHedgeFund,
  staffFund(1 / 3),
  serveClients(0),
  investInFinds(1),
  growFactory,
  hireFactoryManager(0.03),
  fillKeyPosts(0.006),
  listCompany(0.25),
  spendOnName(1.5, 1),
  signContracts,
  ownMine('farm'),
  ownLogistics,
  takeOver(false),
  giveExtraMoney(0.01),
)

function start(state: GameState): GameState {
  const founded = foundCompany(withCash(state, 1_000_000), 'car-parts', 'Brightline')
  if (!founded.ok) throw new Error(founded.error)
  return RULE_TEMPLATES.reduce((next, { id }) => {
    const added = addAutomationRule(next, id)
    return added.ok ? added.state : next
  }, founded.state)
}

function play(state: GameState, days: number): GameState {
  for (let day = 0; day < days; day++) state = runDays(useEverything(state), 1)
  return state
}

const toJson = (state: GameState): GameState => JSON.parse(JSON.stringify(state)) as GameState

/** A load works out the price of funds again, from stocks that moved since the last tick. */
const withoutFundPrices = (state: GameState): GameState => ({
  ...state,
  assets: Object.fromEntries(
    Object.entries(state.assets).filter(([id]) => !ETFS.some((fund) => fund.id === id)),
  ),
})

// What the old save lacks gets its luck from the clock, so the clock stands still here.
const clock = vi.spyOn(Date, 'now').mockReturnValue(7)
const oldGame = migrateSave(saveV4)
clock.mockRestore()

describe.each([
  ['a new game', createInitialState(7)],
  ['an old save', oldGame],
])('%s with every system in use', (_, game) => {
  if (!game) throw new Error('The old save did not load')
  const end = play(start(game), DAYS_PER_YEAR)

  it('uses them', () => {
    expect(end.fund).toBeTruthy()
    expect(end.staff.length).toBeGreaterThan(2)
    expect(end.clients.jobs.length + end.clients.results.length).toBeGreaterThan(0)
    // A stake may be sold again by now. When the first find comes is luck.
    const hasFind = ({ journal }: GameState) => journal.some(({ kind }) => kind === 'gemFound')
    let later = end
    for (let month = 0; month < 12 && !hasFind(later); month++) later = play(later, DAYS_PER_YEAR / 12)
    expect(hasFind(later)).toBe(true)
    expect(end.desk.positions.length).toBeGreaterThan(0)
  })

  it('has no broken numbers and no account below zero', () => {
    expect(findBrokenNumbers(end)).toEqual([])
    for (const { cash } of Object.values(end.accounts)) expect(cash).toBeGreaterThanOrEqual(0)
  })

  it('is the same after saving and loading', () => {
    const loaded = migrateSave(toJson(end))
    if (!loaded) throw new Error('The save did not load')
    expect(withoutFundPrices(toJson(loaded))).toEqual(withoutFundPrices(toJson(end)))
  })
})
