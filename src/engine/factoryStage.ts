import { NEW_LINE_ORDERS, TICKS_PER_DAY } from '../data/config'
import type {
  CompanyId,
  CompanyState,
  FactorySite,
  GameModifiers,
  GameState,
} from '../types/game'
import { getAccount, setAccount } from './accounts'
import { getResults } from './company'
import { countLines, getIndustry, getSiteTier, perDay } from './factory'
import { record } from './journal'

/**
 * Once per market day: permits arrive, lines get finished, and each company with an
 * account of its own is paid its result of the day. Companies without an account
 * keep their result to themselves, as all others in the background do.
 */
export function runFactories(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  for (const [id, company] of Object.entries(state.companies)) {
    if (company.factory) state = finishWork(state, id, company)
    if (Object.hasOwn(state.accounts, id)) state = payResult(state, id)
  }
  return state
}

const setCompany = (state: GameState, id: CompanyId, company: CompanyState): GameState => ({
  ...state,
  companies: { ...state.companies, [id]: company },
})

function finishWork(state: GameState, id: CompanyId, company: CompanyState): GameState {
  const { factory } = company
  if (!factory) return state
  const sites = factory.sites.map((site) => advanceSite(site, state.tick))
  if (sites.every((site, index) => site === factory.sites[index])) return state
  const changed = { ...factory, sites }
  // More lines reach more customers, until the market is full. `growth.ts` decides how
  // many of them are won.
  const { line, marketAnnual } = getIndustry(factory)
  const room = Math.max(0, 1 - company.demandAnnual / marketAnnual)
  const gained = (countLines(changed) - countLines(factory)) * line.revenueAnnual * room
  let next = setCompany(state, id, {
    ...company,
    revenueAnnual: company.revenueAnnual + gained * NEW_LINE_ORDERS,
    demandAnnual: company.demandAnnual + gained,
    factory: changed,
  })
  for (const [index, site] of sites.entries()) {
    if (site.status === 'permitted' && factory.sites[index]?.status === 'applied') {
      const label = `Permit granted: ${getSiteTier(site).name}`
      next = record(next, { kind: 'permitGranted', subjectId: id, label })
    }
  }
  return next
}

/** The same object when nothing is due. */
function advanceSite(site: FactorySite, tick: number): FactorySite {
  if (site.status === 'applied') {
    return tick >= site.permitTick ? { ...site, status: 'permitted' } : site
  }
  const building = site.building.filter((readyTick) => readyTick > tick)
  const finished = site.building.length - building.length
  return finished > 0 ? { ...site, lines: site.lines + finished, building } : site
}

/** A loss that cash cannot cover adds to the loan, so there is always a way on. */
function payResult(state: GameState, id: CompanyId): GameState {
  const account = getAccount(state, id)
  const company = state.companies[id]
  if (!account || !company) return state
  const cash = account.cash + perDay(getResults(state, company).profitAnnual)
  if (cash >= 0 || !company.factory) return setAccount(state, { ...account, cash })
  const factory = { ...company.factory, loan: company.factory.loan - cash }
  return setCompany(setAccount(state, { ...account, cash: 0 }), id, { ...company, factory })
}
