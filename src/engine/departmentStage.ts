import { DAYS_PER_YEAR, OFFICER_CASH_SHARE, TICKS_PER_DAY } from '../data/config'
import type { GameModifiers, GameState } from '../types/game'
import { decide } from './decision'
import { DEPARTMENTS, getOfficerSkill } from './departments'
import { getInvestable } from './reserve'
import { forkRng } from './rng'
import { onlyOn } from './switches'

/**
 * Once per market day: budgets come in, and officers who have a decision due make it.
 * Companies take turns, so that not all of them decide on the same day.
 */
export function runDepartments(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const day = state.tick / TICKS_PER_DAY
  const fork = forkRng(state.rngState)
  let chance = fork.own
  const changed: GameState['companies'] = {}
  const accounts = { ...state.accounts }

  for (const [index, [id, before]] of Object.entries(state.companies).entries()) {
    let company = before
    for (const { id: departmentId, everyDays, getUsualBudget, getOptions } of onlyOn('department', DEPARTMENTS)) {
      const current = company.departments[departmentId]
      if (!current) continue
      const budgetAnnual = getUsualBudget
        ? (current.effort ?? 1) * getUsualBudget(company)
        : current.budgetAnnual
      const department = { ...current, fund: current.fund + budgetAnnual / DAYS_PER_YEAR }
      if ((day + index) % everyDays === 0) {
        const skill = getOfficerSkill(company, departmentId, department)
        const own = Object.hasOwn(accounts, id) ? accounts[id] : undefined
        // What the player saves for is not theirs to spend.
        const cash = own ? getInvestable({ ...state, accounts }, own).cash : Infinity
        const options = getOptions(state, company, department, skill).filter(
          ({ choice }) =>
            !choice.isOptional || (choice.oneTimeCost ?? 0) <= cash * OFFICER_CASH_SHARE,
        )
        const decision = decide(chance, options, skill)
        chance = decision.rngState
        if (decision.picked) {
          const { choice } = decision.picked
          department.fund = Math.max(0, department.fund - choice.spend)
          company = { ...company, ...choice.company }
          const account = Object.hasOwn(accounts, id) ? accounts[id] : undefined
          if (account && choice.oneTimeCost) {
            accounts[id] = { ...account, cash: account.cash - choice.oneTimeCost }
          }
        }
      }
      company = {
        ...company,
        departments: { ...company.departments, [departmentId]: department },
      }
    }
    if (company !== before) changed[id] = company
  }
  if (Object.keys(changed).length === 0) return state
  return { ...state, accounts, companies: { ...state.companies, ...changed }, rngState: fork.rngState }
}
