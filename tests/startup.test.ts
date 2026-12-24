import { afterEach, describe, expect, it, test } from 'vitest'
import { unwrap } from '../balance/setups'
import { STARTUP_CASH } from '../src/data/config'
import { INDUSTRIES } from '../src/data/industries'
import { HELPER_TYPES, SMALL_BEGINNINGS, STARTUP_CUSTOMERS, STARTUP_PLACES, STARTUP_TOOLS } from '../src/data/startup'
import {
  addStartupHelper,
  buyStartupTool,
  closeStartup,
  moveStartup,
  openFirstHall,
  openGarage,
  setStartupCustomer,
} from '../src/engine/actions'
import { getAccount, setAccount } from '../src/engine/accounts'
import { getAfkIncome } from '../src/engine/afk'
import { getApplicants } from '../src/engine/candidates'
import { getBranches, getMainCompany } from '../src/engine/factory'
import { getHelpers } from '../src/engine/helpers'
import { MANAGER_SLOT } from '../src/engine/keyPeople'
import { migrateSave } from '../src/engine/save'
import { getDeposit, getStartupFlow } from '../src/engine/startup'
import { runStartup } from '../src/engine/startupStage'
import { getStartupView } from '../src/engine/startupView'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import { getTabs } from '../src/engine/worlds'
import type { GameState, StartupState } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'

afterEach(() => setSwitchedOff())

/** The id of one of those who offer to help now. */
const helper = (state: GameState, index = 0) => getHelpers(state)[index]?.id ?? ''

function start(industryId = 'clothing', index = 0, seed = 1): GameState {
  const state = createInitialState(seed)
  return unwrap(openGarage(state, industryId, 'Brightline', helper(state, index)))
}

const get = (state: GameState): StartupState => {
  if (!state.startup) throw new Error('No garage')
  return state.startup
}

const cash = (state: GameState) => getAccount(state, get(state).accountId)?.cash ?? NaN

const rich = (state: GameState, amount = 10_000_000): GameState => {
  const account = getAccount(state, get(state).accountId)
  if (!account) throw new Error('No account')
  return setAccount(state, { ...account, cash: amount })
}

/** Only the workshop moves on, so that long stretches stay quick. */
const work = (state: GameState, days: number): GameState => {
  for (let day = 0; day < days; day++) state = runStartup({ ...state, tick: state.tick + 20 })
  return state
}

describe('registries', () => {
  it('have unique ids, and a small beginning for every product', () => {
    for (const list of [STARTUP_PLACES, STARTUP_TOOLS, STARTUP_CUSTOMERS, HELPER_TYPES]) {
      expect(new Set(list.map(({ id }) => id)).size).toBe(list.length)
    }
    const products = INDUSTRIES.flatMap((industry) => getBranches(industry).map(({ goodId }) => goodId))
    expect(products.filter((id) => !SMALL_BEGINNINGS[id])).toEqual([])
    const places = STARTUP_PLACES.map(({ id }) => id)
    expect(STARTUP_TOOLS.filter(({ placeId }) => !places.includes(placeId))).toEqual([])
  })
})

describe('helpers', () => {
  const offer = (seed: number) => getHelpers(createInitialState(seed))

  it('are other people in every game, and the same ones as long as it lasts', () => {
    const state = createInitialState(5)
    expect(getHelpers(runDays(state, 3))).toEqual(getHelpers(state))
    const names = [1, 2, 3, 4, 5].flatMap((seed) => offer(seed).map(({ name }) => name))
    expect(new Set(names).size).toBeGreaterThan(10)
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => offer(seed)[0]?.story)).size).toBeGreaterThan(2)
  })

  it('differ from each other, and one of the first is decent', () => {
    for (let seed = 0; seed < 50; seed++) {
      const helpers = getHelpers({ seed, startup: null })
      expect(new Set(helpers.map(({ story }) => story)).size).toBe(helpers.length)
      const isDecent = helpers.some(({ story, skill }) => {
        const [least, most] = HELPER_TYPES.find((type) => type.story === story)?.skill ?? [0, 0]
        return skill >= least + 0.75 * (most - least)
      })
      expect(isDecent).toBe(true)
    }
  })
})

describe('the garage', () => {
  it('works from the first minute without a click, and never touches the trading firm', () => {
    const before = start()
    const after = runDays(before, 120)
    expect(get(after).people[0]?.done).toBeGreaterThan(0)
    expect(cash(after)).toBeGreaterThan(STARTUP_CASH)
    expect(getMainCompany(after)).toBeNull()
    expect(after.accounts.firm.cash).toBe(before.accounts.firm.cash)
    expect(findBrokenNumbers(after)).toEqual([])
    expect(getTabs('company', after).map(({ id }) => id)).not.toContain('subsidiaries')
  })

  it.each([1, 2, 3, 4])('earns with everyone and every kind of customer, in game %i', (seed) => {
    for (const customer of STARTUP_CUSTOMERS) {
      for (const index of [0, 1, 2]) expect(getStartupFlow(get(start('food', index, seed)), customer).profit).toBeGreaterThan(0)
    }
  })

  it('earns about what the screen says', () => {
    const state = start()
    // Known for good and without practice, so that the average does not move.
    let now: GameState = { ...state, startup: { ...get(state), known: 0.5 } }
    const expected = getStartupFlow(get(now)).profit
    const { skill } = get(now).people[0] ?? { skill: 0 }
    const minutes = 400
    for (let i = 0; i < minutes * 60; i++) {
      now = runStartup({ ...now, tick: now.tick + 20 })
      const startup = get(now)
      now = { ...now, startup: { ...startup, known: 0.5, people: startup.people.map((p) => ({ ...p, skill })) } }
    }
    expect((cash(now) - STARTUP_CASH) / minutes / expected).toBeGreaterThan(0.9)
    expect((cash(now) - STARTUP_CASH) / minutes / expected).toBeLessThan(1.2)
  })

  it('teaches people, and gets the company known by good work', () => {
    const before = start()
    const after = work(before, 600)
    expect(get(after).people[0]?.skill).toBeGreaterThan(get(before).people[0]?.skill ?? 99)
    expect(get(after).known).toBeGreaterThan(get(before).known)
    expect(get(after).known).toBeLessThanOrEqual(1)
  })

  it('refuses what is not possible', () => {
    const state = start()
    expect(openGarage(state, 'food', 'Second', helper(state)).ok).toBe(false)
    expect(moveStartup(state).ok).toBe(false)
    expect(openFirstHall(rich(state)).ok).toBe(false)
    expect(buyStartupTool(rich(state), 'van').ok).toBe(false)
    expect(buyStartupTool(unwrap(buyStartupTool(state, 'hand-tools')), 'hand-tools').ok).toBe(false)
    expect(addStartupHelper(rich(state), get(state).people[0]?.id ?? '').ok).toBe(false)
    const full = unwrap(addStartupHelper(rich(state), helper(state)))
    expect(addStartupHelper(full, helper(full)).ok).toBe(false)
    expect(setStartupCustomer(state, 'nobody').ok).toBe(false)
  })

  it('never owes rent', () => {
    const state = rich(unwrap(moveStartup(rich(start()))), 0)
    expect(cash(work(state, 5))).toBeGreaterThanOrEqual(0)
  })

  it('can be given up', () => {
    const state = unwrap(closeStartup(start()))
    expect(state.startup).toBeNull()
    expect(Object.keys(state.accounts)).toEqual(['firm'])
    expect(openGarage(state, 'food', 'Again', helper(state)).ok).toBe(true)
  })

  it('goes on in AFK mode', () => {
    const state = start()
    expect(getAfkIncome(state)[get(state).accountId]).toBeGreaterThan(0)
  })
})

test.each(INDUSTRIES.map(({ id }) => id))('%s: the first hall takes the money and the people along', (id) => {
  let state = unwrap(addStartupHelper(rich(start(id)), helper(start(id))))
  state = unwrap(moveStartup(state))
  const industry = INDUSTRIES.find((entry) => entry.id === id)
  if (!industry) throw new Error(id)
  const savings = getDeposit(industry)
  expect(openFirstHall(rich(state, savings - 1)).ok).toBe(false)
  const opened = unwrap(openFirstHall(rich(state, savings)))
  const main = getMainCompany(opened)
  expect(opened.startup).toBeNull()
  expect(main?.factory.loan).toBe(industry.foundingLoan)
  expect(getAccount(opened, main?.id ?? '')?.cash).toBe(industry.foundingLoan + savings)
  expect(Object.keys(opened.accounts)).toHaveLength(2)
  expect(getApplicants(opened, MANAGER_SLOT).some((person) => person.id.startsWith('helper-'))).toBe(true)
  expect(getTabs('company', opened).map((tab) => tab.id)).toContain('subsidiaries')
})

test('a save keeps it, and drops what no longer exists', () => {
  const state = runDays(start('computers'), 40)
  const saved = JSON.parse(JSON.stringify(state))
  expect(migrateSave(saved)?.startup).toEqual(get(state))
  const loaded = migrateSave({ ...saved, startup: { ...saved.startup, toolIds: ['gone'], customerId: 'gone', placeId: 'gone' } })
  expect(loaded?.startup).toMatchObject({ toolIds: [], customerId: STARTUP_CUSTOMERS[0].id, placeId: STARTUP_PLACES[0].id })
  expect(migrateSave({ ...saved, startup: { ...saved.startup, industryId: 'gone' } })?.startup).toBeNull()
  expect(migrateSave({ ...saved, startup: undefined })?.startup).toBeNull()
})

test('without the feature it stands still, and the view still works', () => {
  const state = start()
  setSwitchedOff(['feature:startup'])
  expect(runDays(state, 60).startup).toEqual(state.startup)
  expect(getStartupView(state)?.name).toBe('Brightline')
})
