import { describe, expect, it, test } from 'vitest'
import { createTestPerson, withStaff } from '../balance/setups'
import { TICKS_PER_DAY } from '../src/data/config'
import { EVENT_CHOICES } from '../src/data/eventChoices'
import type { WorldId } from '../src/data/tabs'
import { answerEvent } from '../src/engine/actions'
import { beginAfk, getAfkIncome } from '../src/engine/afk'
import { getLastingProfit, getPlainProfit, getResults } from '../src/engine/company'
import { getAnswerView, getQuestionView } from '../src/engine/eventChoiceView'
import { createEventsState, startEvent } from '../src/engine/events'
import { getMainCompany } from '../src/engine/factory'
import { getSector } from '../src/engine/goods'
import { getModifiers } from '../src/engine/modifiers'
import { migrateSave } from '../src/engine/save'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState } from '../src/types/game'
import { runDays, withCompany } from './helpers'

const getMain = (state: GameState) => {
  const main = getMainCompany(state)
  if (!main) throw new Error('No company')
  return main
}

const EVENTS_FOR = {
  'falling-market': 'market-panic',
  'rising-market': 'relief-rally',
  'more-buyers': 'sector-boom',
  'fewer-buyers': 'sector-slowdown',
} as Readonly<Record<string, string>>

/** A firm with a trader and a company, and an event that asks something in one of them. */
function ask(choiceId: string): { state: GameState; world: WorldId } {
  const choice = EVENT_CHOICES.find(({ id }) => id === choiceId)
  const eventId = EVENTS_FOR[choiceId]
  if (!choice || !eventId) throw new Error(`Add an event for ${choiceId}`)
  const quiet = { ...withStaff(withCompany(), createTestPerson('trader', 50)), events: createEventsState() }
  const target =
    choice.world === 'firm'
      ? ({ reach: 'market' } as const)
      : ({ reach: 'sector', sector: getSector(getMain(quiet).company) ?? '' } as const)
  const state = runDays(startEvent(quiet, eventId, target), 1)
  return { state, world: choice.world }
}

function answer(state: GameState, world: WorldId, optionId: string | null): GameState {
  const result = answerEvent(state, world, optionId)
  if (!result.ok) throw new Error(result.error)
  return result.state
}

const pick = (choiceId: string, optionId: string | null) => {
  const { state, world } = ask(choiceId)
  return answer(state, world, optionId)
}

/** Skips to the end of what is open. */
const finish = (state: GameState, world: WorldId): GameState => {
  const open = state.eventChoices.open[world]
  if (!open) return state
  const over = { ...open, endTick: state.tick }
  return runDays({ ...state, events: createEventsState(), eventChoices: { ...state.eventChoices, open: { [world]: over } } }, 1)
}

describe.each(EVENT_CHOICES.map(({ id, options }) => [id, options] as const))('%s', (id, options) => {
  it('asks only the world that it is about', () => {
    const { state, world } = ask(id)
    expect(getQuestionView(state, world)?.options).toHaveLength(options.length)
    expect(getQuestionView(state, world === 'firm' ? 'company' : 'firm')).toBeNull()
  })

  it.each(options)('$name has something good and a price', ({ id: optionId }) => {
    const { state, world } = ask(id)
    const option = getQuestionView(state, world)?.options.find((entry) => entry.id === optionId)
    const lines = [...(option?.lasting ?? []), ...(option?.atOnce ?? [])]
    expect(lines.some(({ isGood }) => isGood)).toBe(true)
    expect((option?.cost ?? 0) > 0 || lines.some(({ isGood }) => !isGood)).toBe(true)
  })

  it.each(options)('$name can be picked once and ends without a trace', ({ id: optionId }) => {
    const { state, world } = ask(id)
    const rich = { ...state, accounts: Object.fromEntries(Object.entries(state.accounts).map(([key, account]) => [key, { ...account, cash: 5_000_000 }])) as GameState['accounts'] }
    const decided = answer(rich, world, optionId)
    expect(answerEvent(decided, world, optionId).ok).toBe(false)
    expect(getAnswerView(decided, world)?.daysLeft).toBeGreaterThan(0)
    const over = finish(decided, world)
    expect(getMain(over).company.eventAnswer).toBeUndefined()
    expect(over.eventChoices.open[world]?.brought ?? 1).not.toBe(0)
    expect(getModifiers(over)).toEqual(getModifiers({ ...over, eventChoices: { open: {}, nextTick: {} } }))
  })
})

test('no answer changes nothing', () => {
  for (const { id } of EVENT_CHOICES) {
    const { state, world } = ask(id)
    const closed = answer(state, world, null)
    expect({ ...closed, eventChoices: null }).toEqual({ ...state, eventChoices: null })
    expect(finish(state, world).eventChoices.open[world]).toBeUndefined()
  }
})

test('there is a pause between two questions', () => {
  const next = runDays(pick('falling-market', null), 5)
  expect(next.events.active.length).toBeGreaterThan(0)
  expect(getQuestionView(next, 'firm')).toBeNull()
  const later = runDays({ ...next, eventChoices: { ...next.eventChoices, nextTick: {} } }, 1)
  expect(getQuestionView(later, 'firm')).not.toBeNull()
})

test('raised prices earn more, but investors do not count on them', () => {
  const { state } = ask('more-buyers')
  const after = pick('more-buyers', 'raise-prices')
  const { company } = getMain(after)
  const { eventAnswer: _none, ...usual } = company
  expect(getResults(after, company).profitAnnual).toBeGreaterThan(getResults(after, usual).profitAnnual)
  expect(getLastingProfit(after, company)).toBe(getLastingProfit(after, usual))
  // Reports leave it out too, or the price would fall by what the company earns more.
  expect(getPlainProfit(after, company)).toBe(getPlainProfit(after, usual))
  expect(company.demandAnnual).toBeLessThan(getMain(state).company.demandAnnual)
  expect(runDays(after, 3).eventChoices.open.company?.brought).toBeGreaterThan(0)
})

test('the best of several people asks for a job', () => {
  const { state } = ask('falling-market')
  const after = pick('falling-market', 'find-talent')
  expect(after.recruits.pool).toHaveLength(state.recruits.pool.length + 1)
  expect(getAnswerView(after, 'firm')?.note).toContain(after.recruits.pool.at(-1)?.person.name)
  expect(after.accounts.firm.cash).toBeLessThan(state.accounts.firm.cash)
})

test('nothing of it counts in AFK mode', () => {
  const prices = beginAfk(pick('more-buyers', 'raise-prices'))
  const { id, company } = getMain(prices)
  const usual = { ...prices, companies: { ...prices.companies, [id]: { ...company, eventAnswer: undefined } } }
  expect(getAfkIncome(prices)[id]).toBe(getAfkIncome(usual)[id])
  const team = pick('falling-market', 'all-hands')
  expect(getModifiers(team).traderXpMult).toBeGreaterThan(getModifiers(beginAfk(team)).traderXpMult)
})

test('decisions survive a save, and do nothing while they are switched off', () => {
  const state = pick('more-buyers', 'raise-prices')
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
  expect(loaded?.eventChoices).toEqual(state.eventChoices)
  expect(loaded && getMain(loaded).company.eventAnswer).toEqual(getMain(state).company.eventAnswer)
  const { company } = getMain(state)
  const withIt = getResults(state, company).profitAnnual
  setSwitchedOff(['feature:eventChoices'])
  expect(getResults(state, company).profitAnnual).toBeLessThan(withIt)
  expect(getAnswerView(state, 'company')).toBeNull()
  setSwitchedOff()
})

test('a question needs time to answer', () => {
  const { state } = ask('falling-market')
  const [event] = state.events.active
  if (!event) throw new Error('No event')
  const late = { ...event, startedTick: state.tick - 100 * TICKS_PER_DAY, endTick: state.tick + 20 * TICKS_PER_DAY }
  const next = runDays({ ...state, events: { ...state.events, active: [late] }, eventChoices: { open: {}, nextTick: {} } }, 1)
  expect(getQuestionView(next, 'firm')).toBeNull()
})
