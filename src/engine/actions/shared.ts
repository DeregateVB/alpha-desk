import type {
  AccountId,
  CompanyId,
  CompanyState,
  FactorySite,
  FactoryState,
  GameState,
  StaffMember,
} from '../../types/game'
import { FIRM_ID, getAccount, setAccount } from '../accounts'
import { getMainCompany } from '../factory'
import { getControl } from '../ownership'
import type { StartNeed } from '../startHelp'
import { getStartHelp } from '../startHelp'

/** What several actions need. */

/**
 * Every player-driven change to the game goes through here. Actions are pure:
 * they validate, then return a new state or an error, and never throw.
 */
export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string }

export type TradeQuantity = number | 'max'

export const ok = (state: GameState): ActionResult => ({ ok: true, state })

export const fail = (error: string): ActionResult => ({ ok: false, error })

/** For whatever `switches.ts` has turned off. */
export const OFF = 'This is switched off for now.'

export const isValidQuantity = (quantity: number) => Number.isFinite(quantity) && quantity > 0

/** Takes a cost from one account, or says no with the given reason. */
export function pay(state: GameState, accountId: AccountId, cost: number, refusal: string): ActionResult {
  const account = getAccount(state, accountId)
  if (!account) return fail('Unknown account.')
  if (cost > account.cash) return fail(refusal)
  return ok(setAccount(state, { ...account, cash: account.cash - cost }))
}

export const payFromFirm = (state: GameState, cost: number, refusal: string): ActionResult =>
  pay(state, FIRM_ID, cost, refusal)

export function updateStaff(
  state: GameState,
  staffId: string,
  change: (member: StaffMember) => StaffMember,
): ActionResult {
  if (!state.staff.some((member) => member.id === staffId)) {
    return fail('Nobody by that name works here.')
  }
  return ok({
    ...state,
    staff: state.staff.map((member) => (member.id === staffId ? change(member) : member)),
  })
}

export const NO_COMPANY = 'You do not run a company yet.'

export const findSite = (state: GameState, siteId: number): FactorySite | undefined =>
  getMainCompany(state)?.factory.sites.find(({ id }) => id === siteId)

export const changeSite = (factory: FactoryState, site: FactorySite): FactoryState => ({
  ...factory,
  sites: factory.sites.map((other) => (other.id === site.id ? site : other)),
})

/**
 * Changes the player's factory for a price, paid from the company's own account.
 * `change` may refuse with a reason.
 */
export function changeFactory(
  state: GameState,
  cost: number,
  change: (factory: FactoryState) => FactoryState | string,
): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  const factory = change(main.factory)
  if (typeof factory === 'string') return fail(factory)
  const paid = pay(state, main.id, cost, 'Your company does not have enough cash.')
  if (!paid.ok) return paid
  return changeMain(paid.state, (company) => ({ ...company, factory }))
}

/** The same for something that a factory cannot start without, if `need` says so. The bank helps with that. */
export function startFactory(
  state: GameState,
  need: StartNeed | null,
  cost: number,
  change: (factory: FactoryState) => FactoryState,
): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  const cash = getAccount(state, main.id)?.cash ?? 0
  const lent = need ? getStartHelp(main.factory, need, cost, cash) : 0
  return changeFactory(state, cost - lent, (factory) => {
    const changed = change(factory)
    return lent > 0 ? { ...changed, loan: changed.loan + lent } : changed
  })
}

export function changeMain(state: GameState, change: (company: CompanyState) => CompanyState): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  const companies: Record<CompanyId, CompanyState> = {
    ...state.companies,
    [main.id]: change(main.company),
  }
  return ok({ ...state, companies })
}

export const NO_SUBSIDIARY = 'This company does not belong to you.'

export const findSubsidiary = ({ companies }: GameState, id: CompanyId): CompanyState | undefined =>
  Object.hasOwn(companies, id) && getControl(companies, id) === 'subsidiary' ? companies[id] : undefined

export const setCompany = (state: GameState, id: CompanyId, company: CompanyState): ActionResult =>
  ok({ ...state, companies: { ...state.companies, [id]: company } })
