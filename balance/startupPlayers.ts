import {
  type ActionResult,
  addStartupHelper,
  buyStartupTool,
  moveStartup,
  openFirstHall,
  setStartupCustomer,
} from '../src/engine/actions'
import { getAccount } from '../src/engine/accounts'
import { getStartupFlow } from '../src/engine/startup'
import { getStartupView } from '../src/engine/startupView'
import type { GameState } from '../src/types/game'
import type { Player } from './types'

/** Stand-ins for a player in the garage. They use the same actions as a real one. */

const attempt = (state: GameState, result: ActionResult): GameState => (result.ok ? result.state : state)

interface Step {
  cost: number
  run: (state: GameState) => ActionResult
}

function getSteps(state: GameState): Step[] {
  const view = getStartupView(state)
  if (!view) return []
  const { tools, helpers, handCost, next } = view
  const steps: Step[] = tools
    .filter(({ isOwned }) => !isOwned)
    .map(({ id, cost }) => ({ cost, run: (s) => buyStartupTool(s, id) }))
  const helper = helpers[0]
  if (handCost !== null && helper) steps.push({ cost: handCost, run: (s) => addStartupHelper(s, helper.id) })
  if (next.loan === null) steps.push({ cost: next.cost, run: moveStartup })
  return steps
}

const getCash = (state: GameState): number =>
  state.startup ? (getAccount(state, state.startup.accountId)?.cash ?? 0) : 0

/** The first hall as soon as the bank agrees. */
const goToBank: Player = (state) => attempt(state, openFirstHall(state))

/** Always works for whoever brings the most now. */
export const pickCustomers: Player = (state) => {
  const view = getStartupView(state)
  if (!view) return state
  const best = view.customers.reduce((a, b) => (b.flow.profit > a.flow.profit ? b : a))
  return best.isPicked ? state : attempt(state, setStartupCustomer(state, best.id))
}

/** Buys whatever is cheapest, as soon as there is enough cash. */
export const buyCheapest: Player = (state) => {
  const step = getSteps(state).sort((a, b) => a.cost - b.cost)[0]
  return goToBank(step && step.cost <= getCash(state) ? attempt(state, step.run(state)) : state)
}

/** Waits for what pays for itself the soonest, by the numbers on the screen. */
export const buyBest: Player = (state) => {
  const before = state.startup
  const account = before && getAccount(state, before.accountId)
  if (!before || !account) return state
  const { profit } = getStartupFlow(before)
  // As if there were enough money, to see what each step would change.
  const rich = { ...state, accounts: { ...state.accounts, [account.id]: { ...account, cash: 1e9 } } }
  let best: Step | null = null
  let least = Infinity
  for (const step of getSteps(state)) {
    const after = step.run(rich)
    const next = after.ok ? pickCustomers(after.state).startup : null
    const gain = next ? getStartupFlow(next).profit - profit : 0
    if (gain <= 0) continue
    // First the time to save for it, then the time until it has paid for itself.
    const minutes = Math.max(0, step.cost - account.cash) / Math.max(1, profit) + step.cost / gain
    if (minutes < least) [best, least] = [step, minutes]
  }
  if (!best) return buyCheapest(state)
  return goToBank(best.cost <= account.cash ? attempt(state, best.run(state)) : state)
}

/** Buys nothing but the next place. */
export const onlyMove: Player = (state) => goToBank(attempt(state, moveStartup(state)))
