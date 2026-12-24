import { expect, it } from 'vitest'
import { WORLDS } from '../src/data/tabs'
import { getNeeds } from '../src/engine/needs'
import { getOverview } from '../src/engine/overview'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import { getHome, isOverview, isPlaceThere } from '../src/engine/worlds'
import { withCompany } from './helpers'

const state = withCompany()

it('shows cards in every world that lead to a place that is there', () => {
  for (const { id } of WORLDS) {
    expect(isOverview(getHome(id, state))).toBe(true)
    const cards = getOverview(state, id)
    expect(cards.length).toBeGreaterThan(2)
    expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length)
    for (const { place, main, figures = [], bars = [] } of cards) {
      expect(isPlaceThere(state, id, place)).toBe(true)
      for (const { value } of [main, ...figures]) if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true)
      for (const { share } of bars) expect(share).toBeGreaterThanOrEqual(0)
    }
  }
})

it('asks for somebody to hire in a new game, and waits with the company until it has a factory', () => {
  const game = createInitialState(2)
  expect(getNeeds(game, 'firm')).toMatchObject([{ id: 'firstHire' }])
  expect(getNeeds(game, 'company')).toBeNull()
  expect(getOverview(game, 'company')).toEqual([])
})

it('leaves out cards of what is switched off', () => {
  const ids = () => getOverview(state, 'firm').map(({ id }) => id)
  setSwitchedOff(['feature:automation'])
  expect(ids()).not.toContain('rules')
  setSwitchedOff([])
})
