import { expect, test } from 'vitest'
import { createTestPerson, startGame, withCash, withStaff } from '../balance/setups'
import { OFFICE_REFUND_SHARE } from '../src/data/config'
import { OFFICES, OFFICE_TIERS } from '../src/data/offices'
import { downgradeOffice, moveOffice, upgradeOffice } from '../src/engine/actions'
import { getOfficeMoves } from '../src/engine/office'
import { migrateSave } from '../src/engine/save'
import { getOfficeTabView } from '../src/engine/selectors'
import type { GameState } from '../src/types/game'

const at = (tierId: string, cash = 1e11): GameState => {
  const state = withCash(startGame(2), cash)
  return { ...state, office: { ...state.office, tierId } }
}
const go = (state: GameState, tierId: string): GameState => {
  const result = moveOffice(state, tierId)
  if (!result.ok) throw new Error(result.error)
  return result.state
}

test('there are twelve offices, and each beside the road stands next to one of it', () => {
  expect(OFFICES).toHaveLength(12)
  for (const { besideId } of OFFICES) if (besideId) expect(OFFICE_TIERS.some(({ id }) => id === besideId)).toBe(true)
})

test('somebody can walk through all twelve, and every one survives a reload', () => {
  let state = at(OFFICE_TIERS[0].id)
  const seen = new Set([state.office.tierId])
  for (const { id } of OFFICE_TIERS) {
    if (id !== state.office.tierId) state = go(state, id)
    seen.add(id)
    for (const { id: other } of OFFICES.filter(({ besideId }) => besideId === id)) {
      const there = go(state, other)
      seen.add(there.office.tierId)
      expect(migrateSave(JSON.parse(JSON.stringify(there)))!.office).toEqual(there.office)
      expect(getOfficeTabView(there).tiers.filter(({ status }) => status === 'current')).toHaveLength(1)
    }
  }
  expect(seen.size).toBe(12)
})

test('a move to the side costs the price less a part of the old one, and up costs all of it', () => {
  const state = at('co-working-suite')
  const { cost } = OFFICES.find(({ id }) => id === 'annex-loft')!
  expect(state.accounts.firm.cash - go(state, 'annex-loft').accounts.firm.cash).toBe(cost * (1 - OFFICE_REFUND_SHARE))
  const beside = at('annex-loft')
  const up = upgradeOffice(beside)
  expect(up.ok && up.state.office.tierId).toBe('boutique-city-office')
})

test('the bridge leads on to the tower and back to the floor beside it', () => {
  const bridge = at('midtown-exchange-floor')
  expect(getOfficeTabView(bridge).tiers.find(({ status }) => status === 'next')?.id).toBe('finance-tower')
  const back = downgradeOffice(bridge)
  expect(back.ok && back.state.office.tierId).toBe('institutional-trading-floor')
})

test('no step can be skipped, and money and seats are needed', () => {
  expect(moveOffice(at('co-working-suite'), 'finance-tower').ok).toBe(false)
  expect(moveOffice(at('co-working-suite', 10), 'annex-loft').ok).toBe(false)
  expect(moveOffice(at('co-working-suite'), 'nowhere').ok).toBe(false)
  const full = withStaff(at('co-working-suite'), ...Array.from({ length: 4 }, (_, i) => ({ ...createTestPerson('trader', 40), id: `t${i}` })))
  expect(getOfficeMoves(full).find(({ tier }) => tier.id === 'annex-loft')?.tooMany).toBe(1)
  expect(moveOffice(full, 'annex-loft').ok).toBe(false)
})
