import { EXTRA_MONEY_SHARES } from '../../data/config'
import type { CompanyId, GameState, GoodId, KeyPerson, SkillPlan } from '../../types/game'
import { getAccount, setAccount } from '../accounts'
import { getCeoCandidates } from '../candidates'
import { getLastingProfit } from '../company'
import { createExtraMoney } from '../extraMoney'
import { getMainCompany } from '../factory'
import { record } from '../journal'
import { createKeyPerson, getKeyHireCost, getKeyPersonIn, getKeyResetCost, setKeyPerson } from '../keyPeople'
import { CEO_ROLE, createManagement, replaceCeo } from '../management'
import { changeOwner } from '../ownership'
import { forkRng } from '../rng'
import {
  cleanPlan,
  findBranch,
  followPlan,
  forgetBranch,
  getFirstPlan,
  getNextSteps,
  getPointsIn,
  learnNext,
} from '../skillTree'
import { delist } from '../stockMarket'
import {
  buysFrom,
  getSaleValue,
  getSubsidiaries,
  getSupplies,
  getTakeoverOffer,
  lowersQuality,
  withSupplier,
} from '../subsidiaries'
import { isFeatureOn } from '../switches'
import type { ActionResult } from './shared'
import {
  changeFactory,
  changeMain,
  fail,
  findSubsidiary,
  NO_COMPANY,
  NO_SUBSIDIARY,
  OFF,
  ok,
  pay,
  setCompany,
} from './shared'

/** Taking over companies, their CEOs, and who supplies whom. */

/**
 * Buys all of a company with the money of the player's own. If it has a stock, everyone
 * who holds shares gets paid, and the stock leaves the market. Whoever ran it stays
 * as CEO. The owner buys from it at once, unless its own products would get worse.
 */
export function takeOverCompany(state: GameState, id: CompanyId): ActionResult {
  if (!isFeatureOn('subsidiaries')) return fail(OFF)
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  const offer = getTakeoverOffer(state, id)
  if (!offer) return fail('This company is not for sale.')
  const paid = pay(state, main.id, offer.price, 'Your company does not have enough cash.')
  if (!paid.ok) return paid
  const { tender } = offer
  const settled = tender
    ? delist(paid.state, id, tender.payout, tender.exceptions)
    : paid.state
  const owned = changeOwner(settled.companies, id, main.id)
  if (!owned) return fail('This company is not for sale.')
  const seed = forkRng((state.rngState ^ state.tick) >>> 0).own
  const profit = getLastingProfit(state, offer.company)
  const management = {
    ...createManagement(id, offer.company.leader, state.tick, seed, offer.company.bosses?.ceo.name),
    ...(profit > 0 && { paidMultiple: offer.price / profit }),
  }
  const companies = { ...owned, [id]: { ...offer.company, ownerId: main.id, management } }
  const linked = getSupplies(main.company, offer.company).reduce(
    (owner, { goodId }) =>
      owner.lines.some((line) => Object.hasOwn(line.suppliers, goodId)) ||
      lowersQuality(state, owner, goodId, id)
        ? owner
        : withSupplier(owner, goodId, id),
    main.company,
  )
  const next = { ...settled, companies: { ...companies, [main.id]: linked } }
  return ok(record(next, { kind: 'takenOver', subjectId: id, label: offer.company.name }))
}

/** Sells a whole subsidiary for what it is worth now. Its CEO goes on without an owner. */
export function sellSubsidiary(state: GameState, id: CompanyId): ActionResult {
  const main = getMainCompany(state)
  const company = findSubsidiary(state, id)
  const account = main && getAccount(state, main.id)
  if (!main || !account || !company) return fail(NO_SUBSIDIARY)
  const { management: _gone, ...free } = company
  const owner = getSupplies(main.company, company)
    .filter(({ goodId }) => buysFrom(main.company, goodId, id))
    .reduce((next, { goodId }) => withSupplier(next, goodId, null), main.company)
  const cash = account.cash + getSaleValue(state, company)
  const companies = { ...state.companies, [id]: { ...free, ownerId: null }, [main.id]: owner }
  return ok(setAccount({ ...state, companies }, { ...account, cash }))
}

/** The new CEO takes the place of the one before, and looks at the team at once. */
export function hireCeo(state: GameState, id: CompanyId, personId: string): ActionResult {
  const candidate = getCeoCandidates(state).find((person) => person.id === personId)
  if (!candidate) return fail('Unknown candidate.')
  const employer = getSubsidiaries(state).find(
    ({ company }) => company.management?.ceo.id === personId,
  )
  if (employer) return fail(`${candidate.name} already runs ${employer.company.name}.`)
  const { boldness, ...profile } = candidate
  return changeCeo(state, id, getKeyHireCost(candidate, CEO_ROLE), () => ({
    ceo: { ...createKeyPerson(profile, CEO_ROLE), skillPlan: getFirstPlan(state, CEO_ROLE) },
    boldness,
  }))
}

/**
 * Makes one of the player's own people CEO. They leave their job in the factory. What they
 * learned there does not help here, so they get their skill points back.
 */
export function sendAsCeo(
  state: GameState,
  id: CompanyId,
  slot: string,
  siteId?: number,
): ActionResult {
  const main = getMainCompany(state)
  const person = main && getKeyPersonIn(main.factory, slot, siteId)
  if (!person) return fail('Nobody has this job.')
  const sent = changeCeo(state, id, 0, () => ({
    // A new job brings out another side of a person.
    ceo: followPlan({
      ...person,
      role: CEO_ROLE,
      perks: [],
      skillPlan: getFirstPlan(state, CEO_ROLE),
      line: null,
    }),
    boldness: 0.5,
  }))
  if (!sent.ok) return sent
  return changeFactory(sent.state, 0, (factory) => setKeyPerson(factory, slot, siteId, null))
}

export function learnCeoSkill(
  state: GameState,
  id: CompanyId,
  branchId: string,
  stepId?: string,
): ActionResult {
  const ceo = findSubsidiary(state, id)?.management?.ceo
  const branch = ceo && findBranch(ceo, branchId)
  if (!ceo || !branch) return fail('Unknown person or branch.')
  if (getNextSteps(ceo, branch).length === 0) return fail(`${ceo.name} has learned all of ${branch.name}.`)
  const learned = learnNext(ceo, branch, stepId)
  return learned ? setCeo(state, id, learned) : fail(`${ceo.name} needs more skill points.`)
}

/** Gives the points of a branch back, paid by the player's company. Switches the plan off. */
export function resetCeoSkillBranch(state: GameState, id: CompanyId, branchId: string): ActionResult {
  const main = getMainCompany(state)
  const ceo = findSubsidiary(state, id)?.management?.ceo
  const branch = ceo && findBranch(ceo, branchId)
  if (!main || !ceo || !branch) return fail('Unknown person or branch.')
  if (getPointsIn(ceo, branch) === 0) return fail(`${ceo.name} has not learned any of ${branch.name}.`)
  const paid = pay(state, main.id, getKeyResetCost(ceo, branch), 'Your company does not have enough cash.')
  return paid.ok ? setCeo(paid.state, id, { ...forgetBranch(ceo, branch), skillPlan: [] }) : paid
}

export function setCeoSkillPlan(state: GameState, id: CompanyId, plan: SkillPlan): ActionResult {
  const ceo = findSubsidiary(state, id)?.management?.ceo
  if (!ceo) return fail(NO_SUBSIDIARY)
  return setCeo(state, id, followPlan({ ...ceo, skillPlan: cleanPlan(plan, ceo) }))
}

/** Money for a subsidiary on top of what it needs, as a share of its sales. */
export function setExtraMoney(state: GameState, id: CompanyId, share: number): ActionResult {
  const company = findSubsidiary(state, id)
  if (!company?.management) return fail(NO_SUBSIDIARY)
  if (!EXTRA_MONEY_SHARES.includes(share)) return fail('Pick one of the amounts.')
  const extraMoney = { ...(company.management.extraMoney ?? createExtraMoney()), share }
  return setCompany(state, id, { ...company, management: { ...company.management, extraMoney } })
}

/** Where the player's company buys an input: from a subsidiary, or for null from anyone. */
export function setSupplier(state: GameState, goodId: GoodId, id: CompanyId | null): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  if (id !== null) {
    const company = findSubsidiary(state, id)
    if (!company) return fail(NO_SUBSIDIARY)
    if (!getSupplies(main.company, company).some((supply) => supply.goodId === goodId)) {
      return fail(`${company.name} makes nothing that you need.`)
    }
  }
  return changeMain(state, (company) => withSupplier(company, goodId, id))
}

/** The same CEO, who learned something. */
function setCeo(state: GameState, id: CompanyId, ceo: KeyPerson): ActionResult {
  const company = findSubsidiary(state, id)
  if (!company?.management) return fail(NO_SUBSIDIARY)
  return setCompany(state, id, { ...company, management: { ...company.management, ceo } })
}

/** A new CEO, for a price that the player's company pays. */
function changeCeo(
  state: GameState,
  id: CompanyId,
  cost: number,
  find: () => { ceo: KeyPerson; boldness: number },
): ActionResult {
  const main = getMainCompany(state)
  const company = findSubsidiary(state, id)
  if (!main || !company?.management) return fail(NO_SUBSIDIARY)
  const paid = pay(state, main.id, cost, 'Your company does not have enough cash.')
  if (!paid.ok) return paid
  const { ceo, boldness } = find()
  const next = replaceCeo(company, ceo, state.tick)
  return setCompany(paid.state, id, { ...next, leader: { skill: ceo.skill, boldness } })
}
