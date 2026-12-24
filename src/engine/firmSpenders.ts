import type { GameState } from '../types/game'
import { FIRM_ID } from './accounts'
import { getTraderBudget } from './desk'
import type { Spender } from './savingsView'
import { canDo } from './staffTasks'

/** Who uses the cash of the trading firm on their own. A limit and never a target. */
export function getFirmSpenders(state: GameState, free: number): Spender[] {
  const traders = state.staff
    .filter((person) => person.accountId === FIRM_ID && canDo(person, 'trade'))
    .map((person): Spender => {
      const { limit, invested } = getTraderBudget(state, person)
      return { key: person.id, name: person.name, purpose: 'shares', atMost: Math.min(free, Math.max(0, limit - invested)) }
    })
  const rules = state.automation.rules.filter(
    ({ enabled, accountId, actionType }) => enabled && accountId === FIRM_ID && actionType === 'buy',
  )
  const all = rules.length > 0 ? [...traders, { key: 'rules', name: 'Your rules', purpose: 'shares', atMost: free }] : traders
  return all.filter(({ atMost }) => atMost > 0)
}
