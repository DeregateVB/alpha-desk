import { EXTRA_MONEY_SHARES, MAX_STAFF_LEVEL, TICKS_PER_DAY, VISITS_SHOWN } from '../data/config'
import { VISIT_KINDS } from '../data/groupVisits'
import { KEY_POSTS_BY_ID } from '../data/keyPeople'
import { MANAGEMENT_POSTS } from '../data/management'
import { getCeoCandidates } from './candidates'
import type { CeoCandidate, CompanyId, CompanyState, FactoryState, GameState, GoodId, KeyPerson } from '../types/game'
import { getAccount } from './accounts'
import { getResults } from './company'
import { viewProduct, type QualityView } from './companyPage'
import { getExposure, type Exposure } from './exposure'
import { createExtraMoney, getExtraMoney, getKnowHowSaving, getUseLabel } from './extraMoney'
import { getMainCompany } from './factory'
import { getGoodName } from './goods'
import { getKeyHireCost, getKeyPotential, getKeyResetCost, getKeySalary, getSeats, getStartingSalary, MANAGER_SLOT } from './keyPeople'
import { getMarket } from './listings'
import { CEO_ROLE, getDutySkill, getManagementModifiers, getManagementWages, getReviewDays } from './management'
import { withOneSkill } from './potential'
import { getSlotRegion } from './regions'
import { getPotentialView, getSkillTreeView, getTraitsView, type PotentialView, type SkillTreeView, type TraitsView } from './selectors'
import { getXpToNextLevel } from './experience'
import {
  buysFrom,
  getRelation,
  getSaleValue,
  getSubsidiaries,
  getSupplies,
  getTakeoverOffers,
  lowersQuality,
  type Relation,
} from './subsidiaries'
import { isFeatureOn } from './switches'
import { getBornTraits } from './traits'

/** Derived values for the companies that belong to the player's own. Only reads. */

export interface GroupView {
  cash: number
  /** What all of them bring per year, and what is saved by buying from them. */
  profitAnnual: number
  savedAnnual: number
  companies: SubsidiaryView[]
  offers: { relation: Relation; title: string; hint: string; entries: OfferView[] }[]
  interests: InterestView[]
  /** Heads who help another company of the group: those who are there now, then the last ones. */
  visits: VisitView[]
}

export interface VisitView {
  key: string
  who: string
  /** What they do, and what it changes. */
  what: string
  change: number
  /** Market days until they leave. Null: they left. */
  daysLeft: number | null
  /** What it saved so far. 0 where it is not about money. */
  saved: number
}

/** Money that the player's accounts have in a rival or a supplier on the stock market. */
export interface InterestView {
  id: CompanyId
  name: string
  ticker: string
  relation: Relation
  accounts: ({ id: string; name: string } & Exposure)[]
  total: number
}

export interface ManagerView {
  id: string
  name: string
  skill: number
  wageAnnual: number
  level: number
  /** Share of the way to the next level. 1 at the highest. */
  progress: number
  traits: TraitsView
  potential: PotentialView | null
  skillTree: SkillTreeView
}

export interface SubsidiaryView {
  id: CompanyId
  name: string
  products: { name: string; quality: QualityView }[]
  revenueAnnual: number
  profitAnnual: number
  /** Of everyone who runs it. Part of its costs. */
  wagesAnnual: number
  /** What a sale would bring now. */
  saleValue: number
  supplies: SupplyView[]
  extraMoney: {
    share: number
    /** What each choice costs per year. */
    options: { share: number; annual: number }[]
    fund: number
    /** What trained workers save per year. */
    saved: number
    lastUse: { label: string; amount: number } | null
  }
  ceo: ManagerView
  /** What the CEO is like when customers want more than the team can handle. */
  style: string
  /** Until the CEO looks at the team again. */
  reviewDays: number
  posts: { id: string; name: string; description: string; person: ManagerView | null; skill: number }[]
  candidates: CeoOption[]
  /** People of the player's own factory who could go there. */
  ownPeople: { slot: string; siteId: number | undefined; name: string; skill: number; job: string }[]
}

export interface SupplyView {
  goodId: GoodId
  name: string
  isUsed: boolean
  neededAnnual: number
  deliveredAnnual: number
  savedAnnual: number
  /** The player's own products would get worse. */
  lowersQuality: boolean
}

export interface CeoOption {
  id: string
  name: string
  skill: number
  style: string
  traits: TraitsView
  potential: PotentialView | null
  wageAnnual: number
  hireCost: number
  status: 'hired' | 'available' | 'tooExpensive' | 'busy'
}

export interface OfferView {
  id: CompanyId
  name: string
  productName: string
  quality: number
  revenueAnnual: number
  profitAnnual: number
  growth: number
  price: number
  canPay: boolean
  /** Null for a company without a stock. */
  stock: {
    ticker: string
    payout: number
    /** What the player's other accounts get for their shares. */
    received: { id: string; name: string; amount: number }[]
  } | null
}

/** Null before the player has founded a company. */
export function getGroupView(state: GameState): GroupView | null {
  const main = getMainCompany(state)
  if (!main) return null
  const cash = getAccount(state, main.id)?.cash ?? 0
  const subsidiaries = getSubsidiaries(state)
  const busy = new Set(subsidiaries.map(({ company }) => company.management?.ceo.id))
  const { profit = 0, supply = 0 } = main.company.groupIncome ?? {}
  const getEntries = (relation: Relation) =>
    getTakeoverOffers(state, relation).map(
      ({ id, company, price, revenueAnnual, profitAnnual, growth, tender }): OfferView => ({
        id,
        name: company.name,
        productName: getProductNames(company),
        quality: Math.max(...company.lines.map(({ quality }) => quality)),
        revenueAnnual,
        profitAnnual,
        growth,
        price,
        canPay: price <= cash,
        stock: tender && {
          ticker: getMarket(state).byId.get(id)?.ticker ?? '',
          payout: tender.payout,
          received: Object.values(state.accounts).flatMap((account) => {
            const shares = account.holdings[id]?.shares ?? 0
            const amount = shares * (tender.exceptions[account.id] ?? tender.payout)
            return amount > 0 ? { id: account.id, name: account.name, amount } : []
          }),
        },
      }),
    )
  return {
    cash,
    profitAnnual: profit,
    savedAnnual: supply,
    companies: subsidiaries.flatMap(({ id, company }) => {
      const { management } = company
      if (!management) return []
      const { teamWageMult } = getManagementModifiers(company)
      return {
        id,
        name: company.name,
        products: company.lines.map((line) => ({
          name: getGoodName(line.goodId),
          quality: viewProduct(state, line),
        })),
        ...getResults(state, company),
        wagesAnnual: getManagementWages(company),
        saleValue: getSaleValue(state, company),
        supplies: getSupplies(main.company, company).map((entry) => ({
          ...entry,
          name: getGoodName(entry.goodId),
          isUsed: buysFrom(main.company, entry.goodId, id),
          lowersQuality: lowersQuality(state, main.company, entry.goodId, id),
        })),
        extraMoney: viewExtraMoney(company),
        ceo: viewManager(state, management.ceo, cash, 1),
        style: getStyle(company.leader?.boldness ?? 0.5),
        reviewDays: getReviewDays(management, state.tick),
        posts: MANAGEMENT_POSTS.map(({ id: postId, name, description, duty }) => {
          const person = management.team[postId]
          return {
            id: postId,
            name,
            description,
            person: person ? viewManager(state, person, cash, teamWageMult) : null,
            skill: getDutySkill(company, duty) ?? 0,
          }
        }),
        candidates: getCeoCandidates(state).map((candidate) =>
          viewCandidate(state, candidate, management.ceo, busy, cash),
        ),
        ownPeople: getOwnPeople(main.factory),
      }
    }),
    offers: [
      {
        relation: 'supplier',
        title: 'Suppliers',
        hint: 'They make what your company needs. With a good CEO you buy from them for less.',
        entries: getEntries('supplier'),
      },
      {
        relation: 'rival',
        title: 'Rivals',
        hint: 'They make the same as you, so you earn from their customers too.',
        entries: getEntries('rival'),
      },
    ],
    interests: getInterests(state, main.company),
    visits: getVisits(state, [main, ...subsidiaries]),
  }
}

function viewExtraMoney(company: CompanyState): SubsidiaryView['extraMoney'] {
  const { share, fund, lastUse } = getExtraMoney(company) ?? createExtraMoney()
  return {
    share,
    options: EXTRA_MONEY_SHARES.map((option) => ({
      share: option,
      annual: option * company.revenueAnnual,
    })),
    fund,
    saved: getKnowHowSaving(company),
    lastUse: lastUse && { label: getUseLabel(lastUse.useId), amount: lastUse.amount },
  }
}

const getVisits = (state: GameState, group: { id: CompanyId; company: CompanyState }[]): VisitView[] =>
  (isFeatureOn('groupVisits') ? group : [])
    .flatMap(({ id, company }) => (company.visits ?? []).map((visit) => ({ id, name: company.name, visit })))
    .sort((a, b) => Number(a.visit.isOver) - Number(b.visit.isOver) || b.visit.untilTick - a.visit.untilTick)
    .slice(0, VISITS_SHOWN)
    .map(({ id, name, visit }) => ({
      key: `${id}:${visit.taskId}:${visit.untilTick}`,
      who: `${visit.name} of ${visit.fromName} ${visit.isOver ? 'helped' : 'helps'} ${name}`,
      what: VISIT_KINDS[visit.taskId].what,
      change: VISIT_KINDS[visit.taskId].sign * visit.strength,
      daysLeft: visit.isOver ? null : Math.max(0, visit.untilTick - state.tick) / TICKS_PER_DAY,
      saved: visit.saved,
    }))

/** The most money first. */
function getInterests(state: GameState, owner: CompanyState): InterestView[] {
  const exposures = Object.values(state.accounts).map((account) => ({
    id: account.id,
    name: account.name,
    companies: getExposure(state, account),
  }))
  return getMarket(state)
    .stocks.flatMap(({ id, name, ticker }): InterestView[] => {
      const company = state.companies[id]
      const relation = company?.ownerId === null ? getRelation(owner, company) : null
      const accounts = exposures.flatMap(({ companies, ...account }) => {
        const exposure = companies.get(id)
        return exposure ? { ...account, ...exposure } : []
      })
      if (!relation || accounts.length === 0) return []
      const total = accounts.reduce((sum, { shares, throughFunds }) => sum + shares + throughFunds, 0)
      return [{ id, name, ticker, relation, accounts, total }]
    })
    .sort((a, b) => Math.abs(b.total) - Math.abs(a.total))
}


const getProductNames = ({ lines }: CompanyState): string =>
  lines.map(({ goodId }) => getGoodName(goodId)).join(', ')

/** The limits are only words for the player. */
function getStyle(boldness: number): string {
  if (boldness < 0.34) return 'Careful'
  return boldness > 0.66 ? 'Bold' : 'Balanced'
}

const viewManager = (state: GameState, person: KeyPerson, cash: number, wageMult: number): ManagerView => ({
  id: person.id,
  name: person.name,
  skill: person.skill,
  wageAnnual: getKeySalary(person) * wageMult,
  level: person.level,
  progress: person.level < MAX_STAFF_LEVEL ? person.xp / getXpToNextLevel(person.level) : 1,
  traits: getTraitsView(state, person),
  potential: getPotentialView(state, person.id, withOneSkill(person)),
  skillTree: getSkillTreeView(person, cash, (branch) => getKeyResetCost(person, branch)),
})

function viewCandidate(
  state: GameState,
  profile: CeoCandidate,
  ceo: KeyPerson,
  busy: ReadonlySet<string | undefined>,
  cash: number,
): CeoOption {
  const { id, name, skill, boldness } = profile
  const hireCost = getKeyHireCost(profile, CEO_ROLE)
  const isHired = ceo.id === id
  let status: CeoOption['status'] = cash >= hireCost ? 'available' : 'tooExpensive'
  if (busy.has(id)) status = isHired ? 'hired' : 'busy'
  return {
    id,
    name,
    skill: isHired ? ceo.skill : skill,
    style: getStyle(boldness),
    traits: getTraitsView(state, { id, role: CEO_ROLE, traits: getBornTraits({ ...profile, role: CEO_ROLE }) }),
    potential: getPotentialView(state, id, withOneSkill(isHired ? ceo : { skill, potential: getKeyPotential(profile) })),
    wageAnnual: isHired ? getKeySalary(ceo) : getStartingSalary(profile, CEO_ROLE),
    hireCost,
    status,
  }
}

const getJobName = (slot: string): string => {
  const region = getSlotRegion(slot)
  if (region) return `Leader of the ${region.name}`
  return slot === MANAGER_SLOT ? 'Factory manager' : (KEY_POSTS_BY_ID.get(slot)?.name ?? slot)
}

const getOwnPeople = (factory: FactoryState): SubsidiaryView['ownPeople'] =>
  getSeats(factory).map(({ slot, siteId, person: { name, skill } }) => ({
    slot,
    siteId: siteId ?? undefined,
    name,
    skill,
    job:
      getJobName(slot) +
      (siteId !== null && factory.sites.length > 1 ? `, plant ${siteId}` : ''),
  }))
