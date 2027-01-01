import { expect, test } from 'vitest'
import { FIRST_BUY_SHARE, LOOK_DAYS, TICKS_PER_DAY } from '../src/data/config'
import { PROMOTIONS } from '../src/data/promotions'
import { INTERNS } from '../src/data/traders'
import { startLook } from '../src/engine/looks'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { previewPromotion } from '../src/engine/stats'
import type { GameState, StaffMember } from '../src/types/game'

const intern = createStaffMember(INTERNS[0]!)
const withMember = (member: StaffMember): GameState => ({ ...createInitialState(5), staff: [member] })
const days = (member: StaffMember, action: 'buy' | 'sell' = 'buy'): number => {
  const state = withMember(member)
  const next = startLook(state, member, { assetId: 'kern', action }, 0, 30)
  return (next.desk.looks[member.id]!.untilTick - state.tick) / TICKS_PER_DAY
}

test('only the first purchase of an intern of the firm is studied faster', () => {
  const seasoned = { ...intern, record: { ...intern.record, closedTrades: 1 } }
  expect(days(intern)).toBeLessThan(days(seasoned))
  expect(days(intern)).toBeLessThanOrEqual(LOOK_DAYS * FIRST_BUY_SHARE)
  expect(days({ ...intern, archetypeId: 'day-trader' })).toBe(days({ ...seasoned, archetypeId: 'day-trader' }))
  expect(days({ ...intern, accountId: 'other' })).toBe(days({ ...seasoned, accountId: 'other' }))
  expect(days(intern, 'sell')).toBe(days(seasoned, 'sell'))
})

test('a promotion can be looked at before it happens, and nothing is changed by looking', () => {
  const state = withMember(intern)
  const shown = PROMOTIONS.map(({ to }) => previewPromotion(state, intern.id, to))
  expect(shown.some((changes) => changes.length > 0)).toBe(true)
  expect(state.staff[0]!.archetypeId).toBe('intern')
})
