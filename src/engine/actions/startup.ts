import { INSIGHT_FULL_DAYS, MAX_COMPANY_NAME_LENGTH, NEW_BRAND, STARTUP_CASH, STARTUP_KNOWN } from '../../data/config'
import { INDUSTRIES_BY_ID } from '../../data/industries'
import { KEY_POSTS } from '../../data/keyPeople'
import { STARTUP_CUSTOMERS, STARTUP_PLACES, STARTUP_TOOLS } from '../../data/startup'
import type { GameState, GoodId, StartupState } from '../../types/game'
import { createAccount, getAccount, setAccount } from '../accounts'
import { createBrand } from '../brand'
import { getBranches, getMainCompany } from '../factory'
import { getHelpers } from '../helpers'
import { record } from '../journal'
import { MANAGER_SLOT } from '../keyPeople'
import { hashText } from '../rng'
import {
  createStartupPerson,
  getDeposit,
  getHandCost,
  getKnownAfterMove,
  getNameHeadStart,
  getNextPlace,
  getStartupIndustry,
  isToolAvailable,
} from '../startup'
import { isFeatureOn, isOn } from '../switches'
import { createTalent } from '../talents'
import { foundCompany } from './factory'
import type { ActionResult } from './shared'
import { fail, NO_COMPANY, OFF, ok } from './shared'

/** The small beginning of the player's company. */

const NO_STARTUP = 'You have no workshop.'

/** Starts the player's company at home, with a little money of its own and one helper. */
export function openGarage(
  state: GameState,
  industryId: string,
  name: string,
  helperId: string,
  productId?: GoodId,
): ActionResult {
  if (!(isFeatureOn('ownCompany') && isFeatureOn('startup') && isOn('industry', industryId))) return fail(OFF)
  const industry = INDUSTRIES_BY_ID.get(industryId)
  if (!industry) return fail('Unknown industry.')
  if (state.startup || getMainCompany(state)) return fail('You already run a company.')
  const cleanName = name.trim().slice(0, MAX_COMPANY_NAME_LENGTH)
  if (!cleanName) return fail('Give your company a name.')
  const branch = getBranches(industry).find(({ goodId }) => !productId || goodId === productId)
  if (!branch) return fail('Unknown product.')
  const helper = getHelpers(state).find(({ id }) => id === helperId)
  if (!helper) return fail('Pick someone who helps you.')

  const accountId = `garage-${state.tick}`
  const next: GameState = {
    ...state,
    accounts: { ...state.accounts, [accountId]: createAccount(accountId, cleanName, STARTUP_CASH) },
    startup: {
      accountId,
      name: cleanName,
      industryId,
      productId: branch.goodId,
      placeId: STARTUP_PLACES[0].id,
      customerId: STARTUP_CUSTOMERS[0].id,
      toolIds: [],
      people: [createStartupPerson(helper)],
      known: STARTUP_KNOWN,
      rngState: hashText(`${accountId}-${state.rngState}`),
      results: [],
    },
  }
  return ok(record(next, { kind: 'founded', subjectId: accountId, label: cleanName }))
}

/** Changes the workshop and pays for it from its own cash. */
function payInStartup(
  state: GameState,
  cost: number,
  change: (startup: StartupState) => Partial<StartupState>,
): ActionResult {
  const { startup } = state
  const account = startup && getAccount(state, startup.accountId)
  if (!startup || !account) return fail(NO_STARTUP)
  if (account.cash < cost) return fail('Your company does not have enough cash.')
  const paid = setAccount(state, { ...account, cash: account.cash - cost })
  return ok({ ...paid, startup: { ...startup, ...change(startup) } })
}

/** Whom the next orders come from. Running ones are finished first. */
export function setStartupCustomer(state: GameState, customerId: string): ActionResult {
  if (!STARTUP_CUSTOMERS.some(({ id }) => id === customerId)) return fail('Unknown customers.')
  return payInStartup(state, 0, () => ({ customerId }))
}

export function buyStartupTool(state: GameState, toolId: string): ActionResult {
  const { startup } = state
  const tool = STARTUP_TOOLS.find(({ id }) => id === toolId)
  if (!startup) return fail(NO_STARTUP)
  if (!tool || !isToolAvailable(startup, tool)) return fail('This does not fit in here.')
  if (startup.toolIds.includes(toolId)) return fail('You have this already.')
  return payInStartup(state, tool.cost, ({ toolIds }) => ({ toolIds: [...toolIds, toolId] }))
}

export function addStartupHelper(state: GameState, helperId: string): ActionResult {
  const { startup } = state
  const helper = getHelpers(state).find(({ id }) => id === helperId)
  if (!startup) return fail(NO_STARTUP)
  if (!helper) return fail('This person cannot join.')
  const cost = getHandCost(startup)
  if (cost === null) return fail('There is no room for anybody else here.')
  return payInStartup(state, cost, ({ people }) => ({ people: [...people, createStartupPerson(helper)] }))
}

/** Into the next place, with everything and everyone. */
export function moveStartup(state: GameState): ActionResult {
  const { startup } = state
  const place = startup && getNextPlace(startup)
  if (!startup || !place) return fail(startup ? 'The next step is a hall.' : NO_STARTUP)
  const moved = payInStartup(state, place.cost, () => ({
    placeId: place.id,
    known: getKnownAfterMove(startup, place),
  }))
  if (!moved.ok) return moved
  const label = `${startup.name} moved: ${place.name.toLowerCase()}`
  return ok(record(moved.state, { kind: 'startupMoved', subjectId: place.id, label }))
}

/** Which jobs the first people of the company are made for, the most skilled first. */
const FIRST_JOBS = [MANAGER_SLOT, ...KEY_POSTS.map(({ id }) => id)]

/**
 * The bank lends money for a factory, and the workshop becomes a normal company. Its cash
 * comes along, its name is known already, and its people wait as candidates for the jobs.
 */
export function openFirstHall(state: GameState): ActionResult {
  const { startup } = state
  const account = startup && getAccount(state, startup.accountId)
  if (!startup || !account) return fail(NO_STARTUP)
  if (getNextPlace(startup)) return fail('A workshop comes first.')
  if (account.cash < getDeposit(getStartupIndustry(startup))) return fail('The bank wants to see more savings first.')
  const founded = foundCompany(state, startup.industryId, startup.name, startup.productId)
  if (!founded.ok) return founded
  const main = getMainCompany(founded.state)
  const target = main && getAccount(founded.state, main.id)
  if (!main || !target) return fail(NO_COMPANY)

  const people = startup.people
    .toSorted((a, b) => b.skill - a.skill)
    .flatMap(({ id, name, skill, potential }, index) => {
      const slot = FIRST_JOBS[index]
      return slot ? [createTalent({ id, name, skill: Math.round(skill), potential, slot, foundBy: '' })] : []
    })
  const { [startup.accountId]: _old, ...accounts } = founded.state.accounts
  const { factory } = main
  const next: GameState = {
    ...founded.state,
    startup: null,
    accounts: { ...accounts, firm: state.accounts.firm, [main.id]: { ...target, cash: target.cash + account.cash } },
    companies: {
      ...founded.state.companies,
      [main.id]: {
        ...main.company,
        brand: createBrand(NEW_BRAND * getNameHeadStart(startup)),
        factory: { ...factory, talents: { ...factory.talents, people } },
      },
    },
    // Nobody has secrets after all that time side by side.
    insight: {
      ...founded.state.insight,
      days: { ...founded.state.insight.days, ...Object.fromEntries(people.map(({ id }) => [id, INSIGHT_FULL_DAYS])) },
    },
  }
  return ok(next)
}

/** Gives up the garage or the workshop with everything in it. Another can follow. */
export function closeStartup(state: GameState): ActionResult {
  if (!state.startup) return fail(NO_STARTUP)
  const { [state.startup.accountId]: _gone, ...accounts } = state.accounts
  return ok({ ...state, startup: null, accounts: { firm: state.accounts.firm, ...accounts } })
}
