import { USUAL_FUND_NAME } from '../../data/config'
import type { AccountId, CashReserve, GameState, GoalArg, SavingsGoal } from '../../types/game'
import { getAccount, setAccount } from '../accounts'
import { record } from '../journal'
import { MANAGER_SLOT } from '../keyPeople'
import { getReserveError } from '../reserve'
import type { GoalKindId } from '../savings'
import { getSavings, isGoalKind, isSameGoal, readGoal } from '../savings'
import { isFeatureOn } from '../switches'
import { applyForPermit, buildSections, buyLines, buySiteUpgrade, setSiteProduct } from './factory'
import { hireKeyPerson, hireManager } from './factoryPeople'
import { openFund } from './firm'
import { applyForMine, foundLogisticsFirm, openMine } from './materials'
import { buyEquipment, moveOffice } from './office'
import type { ActionResult } from './shared'
import { fail, OFF, ok } from './shared'
import { buyEye } from './eyes'
import { hireStaff } from './staff'
import { hireCeo, takeOverCompany } from './subsidiaries'

/** What an account saves for, and the cash that nobody touches. */

/** Cash of an account that traders and rules leave alone. */
export function setReserve(state: GameState, accountId: AccountId, reserve: CashReserve): ActionResult {
  const account = getAccount(state, accountId)
  if (!account) return fail('There is no such account.')
  const error = getReserveError(reserve)
  return error ? fail(error) : ok(setAccount(state, { ...account, reserve }))
}

/** How each kind of `GOAL_KINDS` is bought. */
const GOAL_ACTIONS: Record<GoalKindId, (state: GameState, args: readonly GoalArg[]) => ActionResult> = {
  office: (state, [tierId]) => moveOffice(state, String(tierId)),
  gear: (state, [itemId, , kindId]) => buyEquipment(state, String(itemId), typeof kindId === 'string' ? kindId : undefined),
  eye: (state: GameState, [sourceId]: readonly GoalArg[]) => buyEye(state, String(sourceId)),
  colleague: (state, [personId]) => hireStaff(state, String(personId)),
  fund: (state) => openFund(state, USUAL_FUND_NAME),
  permit: (state, [tierId, regionId]) => applyForPermit(state, String(tierId), String(regionId)),
  sections: (state, [siteId, count, crews]) => buildSections(state, Number(siteId), Number(count), Number(crews)),
  lines: (state, [siteId, count]) => buyLines(state, Number(siteId), Number(count)),
  siteUpgrade: (state, [siteId, upgradeId]) => buySiteUpgrade(state, Number(siteId), String(upgradeId)),
  product: (state, [siteId, productId]) => setSiteProduct(state, Number(siteId), String(productId)),
  person: (state, [slot, personId, siteId]) => {
    const plantId = typeof siteId === 'number' ? siteId : undefined
    return slot === MANAGER_SLOT
      ? hireManager(state, String(personId), plantId)
      : hireKeyPerson(state, String(slot), String(personId), plantId)
  },
  takeover: (state, [companyId]) => takeOverCompany(state, String(companyId)),
  ceo: (state, [companyId, personId]) => hireCeo(state, String(companyId), String(personId)),
  minePermit: (state, [typeId]) => applyForMine(state, String(typeId)),
  mine: (state, [claimId]) => openMine(state, Number(claimId)),
  logisticsFirm: foundLogisticsFirm,
}

const buyWanted = (state: GameState, { kind, args }: SavingsGoal): ActionResult =>
  isGoalKind(kind) ? GOAL_ACTIONS[kind](state, args) : fail('This is no longer possible.')

/** Why something on the list cannot be bought now, or null. */
export function getGoalProblem(state: GameState, accountId: AccountId, goal: SavingsGoal): string | null {
  if (!readGoal(state, accountId, goal)) return 'This is no longer possible.'
  const result = buyWanted(state, goal)
  return result.ok ? null : result.error
}

const setGoals = (state: GameState, accountId: AccountId, goals: SavingsGoal[]): ActionResult =>
  ok({ ...state, savings: { ...state.savings, [accountId]: { goals } } })

/** Puts something at the end of the list. */
export function addGoal(
  state: GameState,
  accountId: AccountId,
  kind: GoalKindId,
  args: readonly GoalArg[],
): ActionResult {
  if (!isFeatureOn('savings')) return fail(OFF)
  if (!getAccount(state, accountId)) return fail('Unknown account.')
  const { goals } = getSavings(state, accountId)
  if (goals.some((goal) => isSameGoal(goal, { kind, args }))) return fail('This is on your list already.')
  if (!readGoal(state, accountId, { kind, args })) return fail('This is not possible now.')
  const id = Math.max(0, ...goals.map((goal) => goal.id)) + 1
  return setGoals(state, accountId, [...goals, { id, kind, args: [...args], isAutomatic: false }])
}

export function removeGoal(state: GameState, accountId: AccountId, goalId: number): ActionResult {
  const { goals } = getSavings(state, accountId)
  const left = goals.filter(({ id }) => id !== goalId)
  return left.length < goals.length ? setGoals(state, accountId, left) : fail('This is not on your list.')
}

/** Swaps a goal with the one above or below it. */
export function moveGoal(
  state: GameState,
  accountId: AccountId,
  goalId: number,
  direction: 'up' | 'down',
): ActionResult {
  const goals = [...getSavings(state, accountId).goals]
  const from = goals.findIndex(({ id }) => id === goalId)
  const to = direction === 'up' ? from - 1 : from + 1
  const [moved, other] = [goals[from], goals[to]]
  if (!moved) return fail('This is not on your list.')
  if (!other) return fail(`This is already at the ${direction === 'up' ? 'top' : 'bottom'}.`)
  goals[from] = other
  goals[to] = moved
  return setGoals(state, accountId, goals)
}

export function setGoalAutomatic(
  state: GameState,
  accountId: AccountId,
  goalId: number,
  isAutomatic: boolean,
): ActionResult {
  const { goals } = getSavings(state, accountId)
  if (!goals.some(({ id }) => id === goalId)) return fail('This is not on your list.')
  return setGoals(state, accountId, goals.map((goal) => (goal.id === goalId ? { ...goal, isAutomatic } : goal)))
}

/** Buys something from the list and takes it off. */
export function buyGoal(state: GameState, accountId: AccountId, goalId: number): ActionResult {
  const goal = getSavings(state, accountId).goals.find(({ id }) => id === goalId)
  const found = goal && readGoal(state, accountId, goal)
  if (!goal || !found) return fail('This is no longer possible.')
  const bought = buyWanted(state, goal)
  if (!bought.ok) return bought
  const entry = { kind: 'savedFor', subjectId: goal.kind, label: `Bought from your savings list: ${found.label}`, targetId: String(goal.id) } as const
  return removeGoal(goal.isAutomatic ? record(bought.state, entry) : bought.state, accountId, goalId)
}
