import { expect, test } from 'vitest'
import { getCeoCandidates, getKeyCandidates } from '../src/engine/candidates'
import { createAccount, getAccount, setAccount } from '../src/engine/accounts'
import {
  buyAsset,
  closeOwnCompany,
  foundCompany,
  learnCeoSkill,
  sellSubsidiary,
  sendAsCeo,
  setCeoSkillPlan,
  setExtraMoney,
  setSupplier,
  takeOverCompany,
  type ActionResult,
} from '../src/engine/actions'
import { hireCeo, hireKeyPerson, hireManager } from '../balance/grades'
import { createCompany, getResults } from '../src/engine/company'
import { getExposure } from '../src/engine/exposure'
import { getKnowHowSaving } from '../src/engine/extraMoney'
import { getMainCompany } from '../src/engine/factory'
import { MANAGER_SLOT } from '../src/engine/keyPeople'
import { getMarket } from '../src/engine/listings'
import { getControl } from '../src/engine/ownership'
import { migrateSave } from '../src/engine/save'
import { getSkillTree } from '../src/engine/skillTree'
import { createInitialState } from '../src/engine/state'
import { closeCompany } from '../src/engine/stockMarket'
import { getSaleValue, getSupplies, getTakeoverOffer, getTakeoverOffers } from '../src/engine/subsidiaries'
import { getGroupView } from '../src/engine/subsidiaryView'
import { createTeam } from '../src/engine/plants'
import type { AccountState, CompanyState, GameState } from '../src/types/game'
import { runDays } from './helpers'

const SUPPLIER = 'supplier-x'

function unwrap(result: ActionResult): GameState {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

const getMain = (state: GameState) => {
  const main = getMainCompany(state)
  if (!main) throw new Error('No main company')
  return main
}
const get = (state: GameState, id = SUPPLIER): CompanyState => {
  const company = state.companies[id]
  if (!company) throw new Error(`No ${id}`)
  return company
}
const change = (state: GameState, id: string, part: Partial<CompanyState>): GameState => ({
  ...state,
  companies: { ...state.companies, [id]: { ...get(state, id), ...part } },
})

/** A car maker with a lot of cash, next to a small maker of car parts. */
function start(cash = 1e9, skill = 60): GameState {
  let state = unwrap(foundCompany(createInitialState(7), 'cars', 'Peak'))
  const main = getMain(state)
  const site = { id: 1, tierId: 'plant', status: 'open' as const, permitTick: 0, lines: 10, usedTo: 10, building: [], upgrades: [], team: createTeam() }
  const factory = { ...main.factory, sites: [site] }
  state = change(state, main.id, { revenueAnnual: 1e8, demandAnnual: 1e8, workers: null, factory })
  state = unwrap(hireManager(state, 'manager-raul'))
  const account = getAccount(state, main.id)
  if (!account) throw new Error('No account')
  const supplier: CompanyState = {
    ...createCompany('Brakes', { productId: 'car-parts', revenueAnnual: 3e7, netMargin: 0.1 }),
    leader: { skill, boldness: 0.3 },
  }
  state = { ...state, companies: { ...state.companies, [SUPPLIER]: supplier } }
  return setAccount(state, { ...account, cash })
}
const own = (cash?: number, skill?: number) => unwrap(takeOverCompany(start(cash, skill), SUPPLIER))

test('a takeover is paid by the own company alone, and only for companies that fit', () => {
  const before = start()
  const offer = getTakeoverOffer(before, SUPPLIER)
  expect(offer?.relation).toBe('supplier')
  const after = own()
  expect(getControl(after.companies, SUPPLIER)).toBe('subsidiary')
  expect(after.accounts.firm).toEqual(before.accounts.firm)
  const cash = (state: GameState) => getAccount(state, getMain(state).id)?.cash ?? 0
  expect(cash(before) - cash(after)).toBeCloseTo(offer?.price ?? 0)

  expect(takeOverCompany(after, SUPPLIER).ok).toBe(false)
  expect(takeOverCompany(start(1000), SUPPLIER).ok).toBe(false)
  expect(takeOverCompany(before, 'nobody').ok).toBe(false)
  // Companies of another trade are not for sale.
  expect(takeOverCompany(before, 'nova').ok).toBe(false)
  const software = change(before, SUPPLIER, {
    lines: createCompany('', { productId: 'software', revenueAnnual: 1, netMargin: 0 }).lines,
  })
  expect(getTakeoverOffer(software, SUPPLIER)).toBeNull()
  for (const relation of ['supplier', 'rival'] as const) {
    const prices = getTakeoverOffers(before, relation).map(({ price }) => price)
    expect(prices.length).toBeGreaterThan(0)
    expect(prices).toEqual(prices.toSorted((a, b) => a - b))
  }
})

test('the price says nothing about how good the leader is', () => {
  // Whoever runs it, customers see the same sales.
  const price = (skill: number) => {
    const state = change(start(1e9, skill), SUPPLIER, { demandAnnual: 1 })
    return getTakeoverOffer(state, SUPPLIER)?.price
  }
  expect(price(90)).toBeCloseTo(price(10) ?? 0)
})

test('the owner gets what the subsidiary earns, and the CEO picks a team', () => {
  const state = runDays(own(), 60)
  const { company, id } = getMain(state)
  expect(company.groupIncome?.profit).toBeGreaterThan(0)
  const { groupIncome, ...alone } = company
  const { profit: earned = 0, supply = 0, contracts = 0, swing = 0 } = groupIncome ?? {}
  const bonus = earned + supply + contracts + swing
  const profit = getResults(state, company).profitAnnual
  expect(profit - getResults(state, alone).profitAnnual).toBeCloseTo(bonus, 0)
  expect(Object.keys(get(state).management?.team ?? {}).length).toBeGreaterThan(0)
  expect(get(state).leader?.skill).toBe(get(state).management?.ceo.skill)
  expect(state.companies[id]).toBe(company)
})

test('a subsidiary never changes the luck of the rest of the world', () => {
  expect(runDays(own(), 30).rngState).toBe(runDays(start(), 30).rngState)
})

test('a good CEO saves money for the owner, and a bad one costs some', () => {
  const saved = (skill: number) => {
    const state = own(1e9, skill)
    return getSupplies(getMain(state).company, get(state))[0]?.savedAnnual ?? 0
  }
  expect(saved(90)).toBeGreaterThan(saved(50))
  expect(saved(50)).toBeGreaterThan(0)
  expect(saved(5)).toBeLessThan(0)
})

test('the owner can buy elsewhere, and does so when the parts are not good enough', () => {
  const state = own()
  const link = (s: GameState) => getMain(s).company.lines[0]?.suppliers['car-parts']
  expect(link(state)).toBe(SUPPLIER)
  const free = unwrap(setSupplier(state, 'car-parts', null))
  expect(link(free)).toBeUndefined()
  expect(link(unwrap(setSupplier(free, 'car-parts', SUPPLIER)))).toBe(SUPPLIER)
  expect(setSupplier(free, 'software', SUPPLIER).ok).toBe(false)
  expect(setSupplier(free, 'car-parts', 'NOVA').ok).toBe(false)

  const before = start()
  const raise = (company: CompanyState, level: number) =>
    company.lines.map((line) => ({ ...line, quality: level, technology: level }))
  let advanced = change(before, getMain(before).id, { lines: raise(getMain(before).company, 6) })
  const parts = raise(get(before), 6).map((line) => ({ ...line, share: 0.5 }))
  const electronics = parts.map((line) => ({ ...line, goodId: 'electronics' }))
  const rival = { ...get(before), name: 'Better', lines: [...parts, ...electronics] }
  advanced = { ...advanced, companies: { ...advanced.companies, better: rival } }
  expect(link(unwrap(takeOverCompany(advanced, SUPPLIER)))).toBeUndefined()
})

test('the player picks and teaches the CEO, who can also come from the own factory', () => {
  const [candidate] = getCeoCandidates(own())
  const [floor] = getKeyCandidates(own(), 'floor')
  const [branch] = getSkillTree('ceo').branches
  if (!candidate || !floor || !branch) throw new Error('Nobody')
  let state = unwrap(hireCeo(own(), SUPPLIER, candidate.id))
  expect(get(state).leader?.skill).toBe(candidate.skill)
  expect(hireCeo(state, SUPPLIER, candidate.id).ok).toBe(false)
  expect(hireCeo(state, getMain(state).id, candidate.id).ok).toBe(false)
  expect(learnCeoSkill(state, SUPPLIER, branch.id).ok).toBe(false)

  state = unwrap(hireKeyPerson(state, 'floor', floor.id))
  state = unwrap(sendAsCeo(state, SUPPLIER, 'floor'))
  expect(get(state).management?.ceo.name).toBe(floor.name)
  expect(getMain(state).factory.sites[0]?.team.keyPeople.floor).toBeUndefined()
  expect(sendAsCeo(state, SUPPLIER, 'floor').ok).toBe(false)
  state = unwrap(sendAsCeo(state, SUPPLIER, MANAGER_SLOT))
  expect(getMain(state).factory.sites[0]?.team.manager).toBeNull()

  const { management } = get(state)
  if (!management) throw new Error('No team')
  state = change(state, SUPPLIER, { management: { ...management, ceo: { ...management.ceo, level: 3 } } })
  expect(get(unwrap(learnCeoSkill(state, SUPPLIER, branch.id))).management?.ceo.perks).toHaveLength(1)
  expect(get(unwrap(setCeoSkillPlan(state, SUPPLIER, [branch.id]))).management?.ceo.perks).toHaveLength(1)
})

test('a subsidiary can be sold, fail or lose its owner, and nothing is left behind', () => {
  const state = runDays(own(), 30)
  const sold = unwrap(sellSubsidiary(state, SUPPLIER))
  expect(get(sold).management).toBeUndefined()
  expect(get(sold).ownerId).toBeNull()
  expect(getMain(sold).company.lines[0]?.suppliers).toEqual({})
  expect(getMain(runDays(sold, 1)).company.groupIncome).toBeUndefined()
  // Buying and selling again costs money.
  const cash = (s: GameState) => getAccount(s, getMain(s).id)?.cash ?? 0
  expect(cash(unwrap(sellSubsidiary(own(), SUPPLIER)))).toBeLessThan(cash(start()))

  const failed = closeCompany(state, SUPPLIER)
  expect(failed.journal[0]?.kind).toBe('subsidiaryClosed')
  expect(getMain(runDays(failed, 1)).company.groupIncome).toBeUndefined()

  const free = runDays(unwrap(closeOwnCompany(state)), 1)
  expect(get(free).management).toBeUndefined()
  expect(get(free).leader).not.toBeNull()
})

test('a team survives a save, and a broken one is replaced', () => {
  const state = runDays(own(), 30)
  const reload = (value: unknown) => migrateSave(JSON.parse(JSON.stringify(value)))
  expect(reload(state)?.companies[SUPPLIER]).toEqual(get(state))
  expect(getGroupView(state)?.companies).toHaveLength(1)
  const broken = { ...state, companies: { ...state.companies, [SUPPLIER]: { ...get(state), management: { ceo: 5 } } } }
  const loaded = reload(broken)
  expect(loaded?.companies[SUPPLIER]?.management).toBeUndefined()
  // The next day it has a team again.
  expect(loaded && get(runDays(loaded, 1)).management).toBeDefined()
})

/** A listed supplier, of which the firm and a fund hold some. */
function startWithShares(firm: number, fund: number) {
  let state = start(1e13)
  const def = getMarket(state).byId.get('lmno')
  if (def?.kind !== 'stock') throw new Error('No stock')
  const { sharesOutstanding } = def.company
  const hold = (accountId: string, share: number) => {
    const account = getAccount(state, accountId) ?? createAccount(accountId, 'Fund', 0)
    const holdings: AccountState['holdings'] = share > 0 ? { lmno: { shares: share * sharesOutstanding, costBasis: 0 } } : {}
    state = setAccount(state, { ...account, holdings })
  }
  hold('firm', firm)
  hold('fund', fund)
  return { state, sharesOutstanding, price: state.assets.lmno?.price ?? 0 }
}
const cashOf = (state: GameState, id: string) => getAccount(state, id)?.cash ?? 0

test('buying a listed company pays everyone who holds shares, and the stock is gone', () => {
  const { state, sharesOutstanding, price } = startWithShares(0.1, 0.1)
  const offer = getTakeoverOffer(state, 'lmno')
  if (!offer?.tender) throw new Error('No offer')
  const { payout, exceptions } = offer.tender
  expect(payout).toBeGreaterThan(price * 1.2)
  const after = unwrap(takeOverCompany(state, 'lmno'))
  const id = getMain(state).id
  expect(cashOf(state, id) - cashOf(after, id)).toBeCloseTo(offer.price, -2)
  expect(cashOf(after, 'fund') - cashOf(state, 'fund')).toBeCloseTo(0.1 * sharesOutstanding * payout, -2)
  expect(cashOf(after, 'firm') - cashOf(state, 'firm')).toBeCloseTo(
    0.1 * sharesOutstanding * (exceptions.firm ?? 0),
    -2,
  )
  expect(getMarket(after).byId.has('lmno')).toBe(false)
  expect(after.accounts.firm.holdings).toEqual({})
  expect(getControl(after.companies, 'lmno')).toBe('subsidiary')
  expect(getGroupView(state)?.interests.find((entry) => entry.id === 'lmno')?.accounts).toHaveLength(2)
  const later = runDays(after, 5)
  expect(getMain(later).company.groupIncome?.profit).toBeGreaterThan(0)
  const loaded = migrateSave(JSON.parse(JSON.stringify(later)))
  expect(loaded?.companies).toEqual(later.companies)
  expect(loaded?.listings).toEqual(later.listings)
})

test('the trading firm cannot take money out of the company by buying shares first', () => {
  const plain = startWithShares(0, 0)
  const before = getTakeoverOffer(plain.state, 'lmno')
  const bought = unwrap(buyAsset(
    setAccount(plain.state, { ...plain.state.accounts.firm, cash: 1e12 }),
    'lmno',
    Math.floor(plain.sharesOutstanding * 0.3),
  ))
  const offer = getTakeoverOffer(bought, 'lmno')
  // The company pays the same in the end, and the firm only gets its money back.
  expect((offer?.price ?? 0) / (before?.price ?? 1)).toBeCloseTo(1, 2)
  expect(cashOf(unwrap(takeOverCompany(bought, 'lmno')), 'firm')).toBeLessThanOrEqual(1e12)
})

test('buying a listed company and selling it again never makes money', () => {
  const { state } = startWithShares(0, 0)
  // As if nobody wanted the stock.
  const asset = state.assets.lmno
  if (!asset) throw new Error('No price')
  const cheap = { ...state, assets: { ...state.assets, lmno: { ...asset, price: asset.price * 0.3 } } }
  const after = unwrap(sellSubsidiary(unwrap(takeOverCompany(cheap, 'lmno')), 'lmno'))
  const id = getMain(state).id
  expect(cashOf(after, id)).toBeLessThan(cashOf(cheap, id))
})

test('money in an ETF counts for each of its stocks', () => {
  const state = runDays(createInitialState(2), 20)
  const hold = (id: string) =>
    getExposure(state, { ...state.accounts.firm, holdings: { [id]: { shares: 10, costBasis: 0 } } })
  const sum = (id: string) => [...hold(id).values()].reduce((all, { throughFunds }) => all + throughFunds, 0)
  expect(sum('adx')).toBeCloseTo(10 * (state.assets.adx?.price ?? 0))
  expect(sum('adxi')).toBeCloseTo(-10 * (state.assets.adxi?.price ?? 0))
})

// Extra money -----------------------------------------------------------------------------

const cashAfter = (state: GameState) => getAccount(state, getMain(state).id)?.cash ?? 0

test('extra money is paid by the owner, and a good CEO makes more of it', { tags: 'slow' }, () => {
  const plain = own(1e9, 90)
  // Nobody learns much more about a product that is far ahead already.
  const after = (skill: number) => {
    const state = own(1e9, skill)
    const lines = get(state).lines.map((line) => ({ ...line, technology: 40 }))
    return runDays(unwrap(setExtraMoney(change(state, SUPPLIER, { lines }), SUPPLIER, 0.04)), 200)
  }
  expect(setExtraMoney(plain, SUPPLIER, 0.123).ok).toBe(false)
  expect(setExtraMoney(plain, 'nobody', 0.01).ok).toBe(false)

  const first = runDays(unwrap(setExtraMoney(plain, SUPPLIER, 0.04)), 5)
  expect(cashAfter(first)).toBeLessThan(cashAfter(runDays(plain, 5)))

  const saved = (skill: number) => getKnowHowSaving(get(after(skill)))
  expect(saved(95)).toBeGreaterThan(saved(5))
})

test('trained workers do not raise the price of a sale, and forget with time', () => {
  const state = own()
  const { management } = get(state)
  if (!management) throw new Error('No management')
  const trained = change(state, SUPPLIER, {
    management: { ...management, extraMoney: { share: 0, fund: 0, knowHow: 5e6, lastUse: null } },
  })
  expect(getKnowHowSaving(get(trained))).toBeGreaterThan(0)
  expect(getSaleValue(trained, get(trained))).toBe(getSaleValue(state, get(state)))
  const later = get(runDays(trained, 100)).management?.extraMoney?.knowHow ?? 0
  expect(later).toBeLessThan(5e6)
  expect(later).toBeGreaterThan(4e6)
})

test('a save keeps extra money and repairs a broken one', () => {
  const state = runDays(unwrap(setExtraMoney(own(), SUPPLIER, 0.01)), 100)
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
  expect(loaded?.companies[SUPPLIER]?.management).toEqual(get(state).management)
  const { management } = get(state)
  const broken = change(state, SUPPLIER, {
    management: { ...management!, extraMoney: { share: -1, lastUse: 3 } as never },
  })
  expect(migrateSave(JSON.parse(JSON.stringify(broken)))?.companies[SUPPLIER]?.management?.extraMoney).toEqual(
    { share: 0, fund: 0, knowHow: 0, lastUse: null },
  )
})
