import { DEFAULT_BUDGET_SHARE, TICKS_PER_DAY, TICKS_PER_YEAR } from '../src/data/config'
import { CLIENT_TYPES_BY_ID } from '../src/data/clients'
import { COURSES } from '../src/data/courses'
import { CLIENT_PROMISES } from '../src/data/regulars'
import { ARCHETYPES_BY_ID } from '../src/data/staff'
import { EQUIPMENT } from '../src/data/equipment'
import { ROLES } from '../src/data/roles'
import { KEY_POSTS_BY_ID } from '../src/data/keyPeople'
import {
  acceptClient,
  applyForMine,
  applyForPermit,
  buyAsset,
  buyEquipment,
  buyEye,
  downgradeOffice,
  endTrial,
  fireStaff,
  foundLogisticsFirm,
  buyLines,
  investInFind,
  keepFromTrial,
  hireStaff,
  moveStaff,
  openFund,
  openMine,
  listOwnCompany,
  buildSections,
  setFleetLimit,
  setDepartmentEffort,
  setExtraMoney,
  setMarketing,
  signContract,
  setTraderBudget,
  startTrial,
  swapFromTrial,
  sellAsset,
  sellEquipment,
  sellStake,
  setClientPlan,
  takeCourse,
  takeOverCompany,
  takeRescueLoan,
  upgradeOffice,
  watchIndustry,
  type ActionResult,
} from '../src/engine/actions'
import { getEyesView } from '../src/engine/selectors'
import { hireKeyPerson, hireManager } from './grades'
import { FIRM_ID, FUND_ID, getAccount, getMainStaff } from '../src/engine/accounts'
import { getGroupView } from '../src/engine/subsidiaryView'
import { getChance, getForecast, getYearlyGain } from '../src/engine/clientForecast'
import { canServe, getPayRate, getTerms } from '../src/engine/clients'
import { getTraderBudget } from '../src/engine/desk'
import { getClientsView } from '../src/engine/clientsView'
import { getMainCompany } from '../src/engine/factory'
import { getFactoryView as createFactoryView, type FactoryView } from '../src/engine/factoryView'
import { createKeyPerson, getKeyHireCost, isPlantSlot, MANAGER_SLOT } from '../src/engine/keyPeople'
import { getYearlyWorth, withPerson } from '../src/engine/teamWorth'
import { getMaterialsView } from '../src/engine/materialsView'
import { getGearLevels, getNextOfficeTier, getOwned, getOwnedLevel, getSlotUsage } from '../src/engine/office'
import { mean } from './statistics'
import { canDo } from '../src/engine/staffTasks'
import type { ClientOffer, EquipmentItem, EquipmentKind, GameState, GoodId, StaffCandidate, StaffMember } from '../src/types/game'
import { getInsight } from '../src/engine/insight'
import { getPotentialGuess, getPotentialShare } from '../src/engine/potential'
import { getKnownTraits, getTraitsWorth } from '../src/engine/traits'
import { getSalary } from '../src/engine/person'
import type { SeatView } from '../src/engine/plantView'
import { getJobSeekers } from '../src/engine/recruits'
import { getStakeOptions } from '../src/engine/scouting'
import { getEffectiveness, isWorking } from '../src/engine/staffMember'
import { getTakeoverOffers } from '../src/engine/subsidiaries'
import { getTrial, getTrialProblem, isTrialOver } from '../src/engine/trial'
import { getStakesWorth } from '../src/engine/stakes'
import { getWorth } from './measures'
import type { Player } from './types'

/**
 * Simple stand-ins for a player. A habit is one thing they keep doing, and a
 * player is a list of habits. They use the same actions as a real player, so
 * they cannot do anything that the game does not allow.
 */

const views = new WeakMap<GameState, FactoryView | null>()

/** Each habit looks at the same page, so it is only worked out once per state. */
function getFactoryView(state: GameState): FactoryView | null {
  const known = views.get(state)
  if (known !== undefined) return known
  const view = createFactoryView(state)
  views.set(state, view)
  return view
}

/** The first habits come first when money is short. */
export const withHabits =
  (...habits: readonly Player[]): Player =>
  (state) =>
    habits.reduce((next, habit) => habit(next), state)

/** What the game does not allow is simply not done. */
const attempt = (state: GameState, result: ActionResult): GameState =>
  result.ok ? result.state : state

const canSpend = (state: GameState, cost: number, share: number): boolean =>
  cost <= state.accounts.firm.cash * share

/**
 * Hires the best person that costs at most this share of the cash. Analysts
 * only help traders, so two traders come first, and there are never more analysts than traders.
 */
export const hirePeople =
  (share: number): Player =>
  (state) => {
    const team = getMainStaff(state.staff).filter(({ role }) => !ROLES[role].isPost)
    const traders = team.filter(({ role }) => role === 'trader').length
    const needsTrader = traders < 2 || traders <= team.length - traders
    const person = getJobSeekers(state)
      .map((seeker) => seeker.person)
      .filter(
        ({ role, hireCost }) =>
          !ROLES[role].isPost && (role === 'trader' || !needsTrader) && canSpend(state, hireCost, share),
      )
      .sort((a, b) => b.hireCost - a.hireCost)[0]
    return person ? attempt(state, hireStaff(state, person.id)) : state
  }

/** Pays for the cheapest course that somebody still can take, for the skill that counts most in their job. */
export const takeCourses =
  (share: number): Player =>
  (state) => {
    for (const member of getMainStaff(state.staff)) {
      const best = ARCHETYPES_BY_ID.get(member.archetypeId)?.primarySkill
      const course = COURSES.find(({ id }) => !member.courses?.includes(id))
      if (!best || !course || member.study || !canSpend(state, course.cost, share)) continue
      return attempt(state, takeCourse(state, member.id, course.id, best))
    }
    return state
  }

/** Fills each post of its own once the team has this size, with the best person it can pay for. */
export const fillPosts =
  (teamSize: number, share: number): Player =>
  (state) => {
    if (getMainStaff(state.staff).length < teamSize) return state
    const person = getJobSeekers(state)
      .map((seeker) => seeker.person)
      .filter(
        ({ role, hireCost }) =>
          ROLES[role].isPost &&
          canSpend(state, hireCost, share) &&
          !getMainStaff(state.staff).some((member) => member.role === role),
      )
      .sort((a, b) => b.hireCost - a.hireCost)[0]
    return person ? attempt(state, hireStaff(state, person.id)) : state
  }

/** How much a perk counts for the player next to skill points. */
const TRAIT_WEIGHT = 10

/** How good someone looks: today's skill, how far they can probably grow, and what is known of their perks. */
export function getLooks(state: GameState, person: Omit<StaffCandidate, 'hireCost'>): number {
  const skill = Math.max(...Object.values(person.skills))
  const guess = getPotentialGuess(person, getPotentialShare(state, person.id))
  const growth = guess ? (guess.low + guess.high) / 2 : skill
  const traits = getKnownTraits(person, getInsight(state, person.id))
  const known = getTraitsWorth(traits)
  const opinion = state.insight.opinions[person.id]?.worth ?? 0
  return (skill + growth) / 2 + (known + opinion) * TRAIT_WEIGHT
}

/** Lets the weakest person go once a recruit for the same role looks better by this much. */
export const improveTeam =
  (margin: number, share: number): Player =>
  (state) => {
    if (state.recruits.pool.length === 0) return state
    const seekers = getJobSeekers(state)
      .filter(({ person, leavesTick }) => leavesTick !== null && !ROLES[person.role].isPost && canSpend(state, person.hireCost, share))
      .map(({ person }) => ({ person, looks: getLooks(state, person) }))
      .sort((a, b) => b.looks - a.looks)
    for (const { person, looks } of seekers) {
      const weakest = getMainStaff(state.staff)
        .filter(({ role }) => role === person.role)
        .map((member) => ({ id: member.id, looks: getLooks(state, member) }))
        .sort((a, b) => a.looks - b.looks)[0]
      if (!weakest || looks < weakest.looks + margin) continue
      const free = attempt(state, fireStaff(state, weakest.id))
      return attempt(free, hireStaff(free, person.id))
    }
    return state
  }

/** How good somebody looks, with what they learned here. A newcomer starts without any of it. */
const getSeatWorth = (state: GameState, member: StaffMember): number =>
  getLooks(state, member) + (member.level - 1) * LEVEL_WEIGHT

/** Points of skill that one level counts for the player. */
const LEVEL_WEIGHT = 1.5

/**
 * Always has somebody on trial whom the firm could pay for. Whoever looks better by this much
 * than the weakest person of the same job takes their seat, and a free seat goes to anybody.
 */
export const tryPeople =
  (margin: number, share: number): Player =>
  (state) => {
    const trial = getTrial(state)
    if (!trial) {
      const best = getJobSeekers(state)
        .filter(({ person }) => !ROLES[person.role].isPost && canSpend(state, person.hireCost, share) && !getTrialProblem(state, person))
        .map(({ person }) => ({ id: person.id, looks: getLooks(state, person) }))
        .sort((a, b) => b.looks - a.looks)[0]
      return best ? attempt(state, startTrial(state, best.id)) : state
    }
    if (!isTrialOver(state)) return state
    const kept = keepFromTrial(state)
    if (kept.ok) return kept.state
    const newcomer = state.staff.find(({ id }) => id === trial.person.id)
    const weakest = state.staff
      .filter(({ id, role }) => role === trial.person.role && id !== trial.person.id)
      .map((member) => ({ id: member.id, looks: getSeatWorth(state, member) }))
      .sort((a, b) => a.looks - b.looks)[0]
    const isBetter = newcomer && weakest && getSeatWorth(state, newcomer) >= weakest.looks + margin
    return attempt(state, isBetter ? swapFromTrial(state, weakest.id) : endTrial(state))
  }

export const moveOffice =
  (share: number): Player =>
  (state) => {
    const next = getNextOfficeTier(state)
    return next && canSpend(state, next.cost, share) ? attempt(state, upgradeOffice(state)) : state
  }

const setBudgets = (state: GameState, share: number): GameState =>
  getMainStaff(state.staff)
    .filter(({ role, mandate }) => role === 'trader' && mandate.budgetShare !== share)
    .reduce((next, { id }) => attempt(next, setTraderBudget(next, id, share)), state)

/**
 * Moves once the office costs at most this share of what the firm is worth. If
 * the money is in shares, traders may not buy new ones until there is enough.
 */
export const saveForOffice =
  (share: number): Player =>
  (state) => {
    const next = getNextOfficeTier(state)
    if (!next || next.cost > getWorth(state) * share) return setBudgets(state, DEFAULT_BUDGET_SHARE)
    const moved = upgradeOffice(state)
    return moved.ok ? setBudgets(moved.state, DEFAULT_BUDGET_SHARE) : setBudgets(state, 0)
  }

/** From this level on, handling more money brings more than learning faster. */
const GROWN_LEVEL = 20

/** The direction that teaches the most while the traders are young, and later the one for the most money. */
function pickKind(state: GameState, item: EquipmentItem): string | undefined {
  const traders = getMainStaff(state.staff).filter((member) => canDo(member, 'trade'))
  const key = mean(traders.map(({ level }) => level)) < GROWN_LEVEL ? 'traderXpMult' : 'bookLimitMult'
  const worth = (kind: EquipmentKind) => kind.levels.at(-1)?.modifiers[key] ?? 1
  return [...(item.kinds ?? [])].sort((a, b) => worth(b) - worth(a))[0]?.id
}

/** Buys the cheapest gear that fits, or its next level. */
export const buyGear =
  (share: number): Player =>
  (state) => {
    const { used, total } = getSlotUsage(state)
    const offers = EQUIPMENT.flatMap((item) => {
      const level = getOwnedLevel(state, item.id)
      const kindId = getOwned(state, item.id)?.kindId ?? pickKind(state, item)
      const cost = getGearLevels(item, kindId)[level]?.cost
      if (cost === undefined || !canSpend(state, cost, share)) return []
      return level > 0 || used + item.slots <= total ? [{ id: item.id, kindId, cost }] : []
    }).sort((a, b) => a.cost - b.cost)
    return offers[0] ? attempt(state, buyEquipment(state, offers[0].id, offers[0].kindId)) : state
  }

/** Opens a hedge fund as soon as investors trust the firm. A fund that failed stays closed. */
/** Buys pictures of the industry where most traders could use them, and moves them along with the team. */
export const buyPictures =
  (share: number): Player =>
  (state) => {
    for (const { id, owned, options, next } of getEyesView(state)) {
      const best = [...options].sort((a, b) => b.traders - a.traders)[0]
      if (!best || best.traders === 0) continue
      if (!owned && next && canSpend(state, next.cost, share)) return attempt(state, buyEye(state, id))
      const unused = owned?.fields.find(({ readers }) => readers.length === 0)
      if (owned && (owned.free > 0 || unused)) return attempt(state, watchIndustry(state, id, best.sector, unused?.sector))
    }
    return state
  }

export const openHedgeFund: Player = (state) =>
  state.fund || state.journal.some(({ kind }) => kind === 'fundClosed')
    ? state
    : attempt(state, openFund(state, 'Test Fund'))

/** Moves the best people of each role to the fund until it has this share of them. */
export const staffFund =
  (share: number): Player =>
  (state) => {
    if (!state.fund) return state
    return Object.values(ROLES).reduce((next, { id }) => {
      const people = next.staff.filter(({ role }) => role === id)
      const inFund = people.filter(({ accountId }) => accountId === FUND_ID).length
      const best = people
        .filter(({ accountId }) => accountId === FIRM_ID)
        .sort((a, b) => getSalary(b) - getSalary(a))
        .slice(0, Math.max(0, Math.round(people.length * share) - inFund))
      return best.reduce((s, person) => attempt(s, moveStaff(s, person.id, FUND_ID)), next)
    }, state)
  }

/**
 * Sends the best free trader to whoever could pay the most. `keep` traders always stay with
 * the firm.
 */
export const serveClients =
  (keep: number): Player =>
  (state) => {
    const free = getMainStaff(state.staff).filter((member) => canServe(member) && isWorking(member))
    const best = free.sort((a, b) => getEffectiveness(b) - getEffectiveness(a))[0]
    const offer = (getClientsView(state)?.offers ?? []).sort(
      (a, b) => b.money * (b.fee + b.gainShare / 10) - a.money * (a.fee + a.gainShare / 10),
    )[0]
    return best && offer && free.length > keep
      ? attempt(state, acceptClient(state, offer.id, best.id))
      : state
  }

/**
 * Looks at every client, every free trader and every promise, and takes what should bring most, less what
 * the trader would make at home. Nobody goes by themselves. `keep` traders always stay with the firm.
 */
export const serveWell =
  (keep: number): Player =>
  (state) => {
    for (const { id, plan } of state.clients.known) if (plan.isOn) state = attempt(state, setClientPlan(state, id, { isOn: false }))
    const free = getMainStaff(state.staff).filter((member) => canServe(member) && isWorking(member))
    if (free.length <= keep) return state
    const [best] = state.clients.offers
      .flatMap((offer) => free.flatMap((trader) => CLIENT_PROMISES.map(({ id: promise }) => ({ offer, trader, promise, value: getClientValue(state, offer, trader, promise) }))))
      .sort((a, b) => b.value - a.value)
    return best && best.value > 0 ? attempt(state, acceptClient(state, best.offer.id, best.trader.id, best.promise)) : state
  }

/** What a client should pay in a year, less what the trader would make at home meanwhile. */
export function getClientValue(state: GameState, offer: ClientOffer, trader: StaffMember, promise: string): number {
  const type = CLIENT_TYPES_BY_ID.get(offer.typeId)
  if (!type) return 0
  const { expected, invested, years } = getForecast(offer, trader, type.days)
  const terms = getTerms({ ...offer, promise })
  const pay = getPayRate({ ...offer, promise }) * offer.money * (type.fee + type.gainShare * Math.max(expected, terms.minGain ?? 0))
  return (pay * getChance(terms, expected, years, invested)) / years - getYearlyGain(trader) * getTraderBudget(state, trader).limit
}

/** Takes the rescue loan as soon as the bank offers it. */
export const askForLoan: Player = (state) => attempt(state, takeRescueLoan(state))

/**
 * Cuts one cost per day while there is debt, the least painful first: own shares,
 * gear, the office, then the most expensive person.
 */
export const cutCosts: Player = (state) => {
  const { upkeep, holdings } = state.accounts.firm
  if (upkeep.unpaid <= 0) return state
  const [gear] = state.office.owned
  const person = [...getMainStaff(state.staff)].sort((a, b) => getSalary(b) - getSalary(a))[0]
  const steps: ActionResult[] = [
    ...Object.keys(holdings).map((id) => sellAsset(state, id, 'max')),
    ...(gear ? [sellEquipment(state, gear.itemId)] : []),
    downgradeOffice(state),
    ...(person ? [fireStaff(state, person.id)] : []),
  ]
  return steps.find((step) => step.ok)?.state ?? state
}

/** Puts all cash into one asset and keeps it. */
export const buyAndHold =
  (assetId: string): Player =>
  (state) =>
    attempt(state, buyAsset(state, assetId, 'max'))

/** Share of the founding loan that is never spent on growth. */
const FACTORY_RESERVE = 0.12

/**
 * Grows the player's own company: the smallest site first, then lines while there are
 * customers for them, and the largest site it can pay for once there is no room.
 */
export const growFactory: Player = (state) => growWith(state, () => undefined)

/**
 * The same for a company that can make several things. `pick` says what the next site makes.
 * Undefined: what the company makes most.
 */
export const growProducts =
  (pick: PickProduct): Player =>
  (state) =>
    growWith(state, pick)

type PickProduct = (view: FactoryView) => GoodId | undefined

function growWith(state: GameState, pick: PickProduct): GameState {
  let view = getFactoryView(state)
  if (!view) return state
  const isFull = view.sites.every(
    ({ status, lines, building, slots, handled, offers, work }) =>
      status === 'open' &&
      !work &&
      ((lines + building >= slots && offers.length === 0) ||
        // Another plant with a manager of its own is better than one that is too large for its people.
        (handled !== null && lines + building + 1 > handled)),
  )
  // One more plant needs somebody with the time to guide it.
  if (isFull && (view.regions[0]?.guidance ?? 1) > 0.6) {
    const { cash } = view
    const [smallest, ...larger] = (view.regions[0]?.permits ?? []).filter(({ slots, first }) => slots > 0 && first.cost < cash)
    // Land costs from the first day, so it should not take forever to fill it.
    const permit =
      view.sites.length === 0
        ? smallest
        : (larger.findLast(({ full }) => full.cost < cash * 2) ?? larger[0] ?? smallest)
    if (permit) state = attempt(state, applyForPermit(state, permit.tier.id, undefined, pick(view)))
  }
  // The next sections are ordered early enough that they are there when the lines need them.
  const reserve = view.industry.foundingLoan * FACTORY_RESERVE
  for (const { id, status, lines, building, slots, offers, work, linesWanted } of view.sites) {
    if (work || (status === 'open' && (lines + building < slots * 0.7 || view.linesShare > 1.3))) continue
    const [least] = offers
    // The first building has to be paid somehow. After that, as much as the lines for it can be paid too.
    const offer =
      offers.findLast(({ count, cost, linesCost }) => count <= 5 && cost + linesCost / 2 < view!.cash - reserve) ??
      (status === 'open' ? undefined : least)
    if (!offer || offer.cost >= view.cash) continue
    // A second crew is for customers who wait, and for those who can easily pay it.
    const spare = (view.cash - reserve - offer.linesCost) / 2
    const way = linesWanted > 0 ? offer.ways.findLast(({ crews, cost }) => crews === 1 || cost < spare) : offer.ways[0]
    state = attempt(state, buildSections(state, id, offer.count, way?.crews))
  }

  view = getFactoryView(state)
  if (!view) return state
  const { industry, cash, sites, branches, linesShare } = view
  const site = sites.find(({ maxBuy, lineCost, product, handled, lines, building }) => {
    const own = branches.find((branch) => branch.product.goodId === product.goodId)
    // The first line of a product brings its first customers.
    const share = own ? (own.own?.linesShare ?? (own.building > 0 ? Infinity : 0)) : linesShare
    const isTooMuch = handled !== null && lines + building + 1 > handled
    return !isTooMuch && maxBuy > 0 && share <= 1.3 && cash - lineCost > industry.foundingLoan * FACTORY_RESERVE
  })
  return site ? attempt(state, buyLines(state, site.id, 1)) : state
}

/** Employs the best manager whose wage is at most this share of sales, once there is a line. Every plant gets its own. */
export const hireFactoryManager =
  (share: number): Player =>
  (state) => {
    const view = getFactoryView(state)
    if (!view) return state
    return view.plants.reduce((next, { siteId, lines, seats: [seat] }) => {
      if (!seat || lines === 0) return next
      const sales = (view.revenueAnnual * lines) / view.lineCount
      const best =
        seat.candidates.findLast(({ manager }) => manager.salaryAnnual <= sales * share) ??
        // Someone has to start. Later plants wait until they can pay for a manager.
        (view.hasManager ? undefined : seat.candidates[0])
      // Nobody changes managers because of one weak month.
      if (!best || (seat.person && best.manager.skill <= seat.person.skill)) return next
      return attempt(next, hireManager(next, best.manager.id, siteId))
    }, state)
  }

/**
 * Gives a job to the best person whose wage is at most this share of the sales they are
 * responsible for, if they are better than whoever does it now. A job that needs a budget
 * stays empty without one.
 */
export const fillKeyPosts =
  (share: number): Player =>
  (state) => {
    const view = getFactoryView(state)
    if (!view?.hasManager) return state
    const idle = view.departments.filter((d) => d.budgetOptions && d.budgetAnnual === 0)
    const fill = (next: GameState, { slot, siteId, holder, candidates }: SeatView, sales: number) => {
      if (idle.some(({ id }) => KEY_POSTS_BY_ID.get(slot)?.duties.includes(id))) return next
      const best = candidates.findLast(({ manager }) => manager.salaryAnnual <= sales * share)?.manager
      return best && best.skill > (holder?.skill ?? 0)
        ? attempt(next, hireKeyPerson(next, slot, best.id, siteId))
        : next
    }
    const staffed = view.companySeats.reduce((next, seat) => fill(next, seat, view.revenueAnnual), state)
    return view.plants.reduce((next, { lines, seats }) => {
      const sales = view.lineCount > 0 ? (view.revenueAnnual * lines) / view.lineCount : 0
      return seats
        .filter(({ slot }) => slot !== MANAGER_SLOT)
        .reduce((after, seat) => fill(after, seat, sales), next)
    }, staffed)
  }

/** Gives a job to a talent from the workers if the company is worth more with them after a year. */
export const hireTalents: Player = (state) => {
  const main = getMainCompany(state)
  if (!main) return state
  const today = getYearlyWorth(state, main.company)
  for (const talent of main.factory.talents.people) {
    const { id, slot } = talent
    const sites = isPlantSlot(slot) ? main.factory.sites.filter(({ lines }) => lines > 0) : [undefined]
    for (const site of sites) {
      const person = createKeyPerson(talent, slot)
      const gain = getYearlyWorth(state, withPerson(main.company, main.factory, slot, site?.id, person)) - today
      if (gain <= getKeyHireCost(talent, slot)) continue
      const hired = slot === MANAGER_SLOT ? hireManager(state, id, site?.id) : hireKeyPerson(state, slot, id, site?.id)
      if (hired.ok) return hired.state
    }
  }
  return state
}

/** Takes the player's company public as soon as investors want it. */
export const listCompany =
  (share: number): Player =>
  (state) =>
    getFactoryView(state)?.stock.isListed === false
      ? attempt(state, listOwnCompany(state, share))
      : state

/** Buys the largest supplier or rival that the own company can pay for, one per day. */
export const takeOver =
  (isListed: boolean): Player =>
  (state) => {
    const main = getMainCompany(state)
    const cash = main ? (getAccount(state, main.id)?.cash ?? 0) : 0
    const offer = [...getTakeoverOffers(state, 'supplier'), ...getTakeoverOffers(state, 'rival')]
      .filter(({ tender, price }) => (tender !== null) === isListed && price <= cash)
      .sort((a, b) => b.price - a.price)[0]
    return offer ? attempt(state, takeOverCompany(state, offer.id)) : state
  }

/** Gives every subsidiary this share of its sales on top. */
export const giveExtraMoney =
  (share: number): Player =>
  (state) =>
    (getGroupView(state)?.companies ?? []).reduce(
      (next, { id, extraMoney }) =>
        extraMoney.share === share ? next : attempt(next, setExtraMoney(next, id, share)),
      state,
    )

/** Gets a permit for one mine of a kind, builds it and keeps it. */
export const ownMine =
  (typeId: string): Player =>
  (state) => {
    const isDone = Object.values(state.companies).some(({ mine }) => mine?.typeId === typeId)
    const entry = getMaterialsView(state)?.types.find(({ type }) => type.id === typeId)
    if (isDone || !entry) return state
    if (entry.canOpen && entry.claimId !== null) return attempt(state, openMine(state, entry.claimId))
    return entry.canApply ? attempt(state, applyForMine(state, typeId)) : state
  }

/** Lets the officer buy trucks for everything, and founds a firm with them once that is possible. */
export const ownLogistics: Player = (state) => {
  const freight = getFactoryView(state)?.freight
  if (!freight) return state
  if (!freight.firm.problem) return attempt(state, foundLogisticsFirm(state))
  return freight.fleet.limit < 1 ? attempt(state, setFleetLimit(state, 1)) : state
}

/** Always buys raw materials at a fixed price, from whoever asks for the least. */
export const signContracts: Player = (state) =>
  (getMaterialsView(state)?.materials ?? []).reduce((next, { id, offers: [cheapest] }) =>
    cheapest ? attempt(next, signContract(next, id, cheapest.supplierId)) : next, state)

/** Always spends this much on marketing and on research. 1 = usual. */
export const spendOnName =
  (marketing: number, research: number): Player =>
  (state) => {
    const view = getFactoryView(state)
    if (!view) return state
    const next =
      view.brand.marketing && view.brand.marketing.effort !== marketing
        ? attempt(state, setMarketing(state, marketing))
        : state
    const isSet = view.departments.some(({ id, effort }) => id === 'research' && effort?.value === research)
    return isSet ? next : attempt(next, setDepartmentEffort(next, 'research', research))
  }

/** Puts all cash of the trading firm into the player's own company and keeps it. */
export const buyOwnStock: Player = (state) => {
  const stock = getFactoryView(state)?.stock
  return stock?.isListed ? attempt(state, buyAsset(state, stock.id, 'max')) : state
}

/** Sells every stake after this many years. */
const sellOldStakes =
  (years: number): Player =>
  (state) =>
    state.stakes
      .filter(({ boughtTick }) => state.tick - boughtTick >= years * TICKS_PER_YEAR)
      .reduce((next, { companyId }) => attempt(next, sellStake(next, companyId)), state)

/** Puts as much as the firm can into every company that analysts found. */
const buyFinds: Player = (state) =>
  state.scouting.finds.reduce((next, find) => {
    const best = getStakeOptions(next, find).at(-1)
    return best ? attempt(next, investInFind(next, find.id, best.amount)) : next
  }, state)

/** Follows every tip of the analysts with spare cash, and sells a stake after this many years. */
export const investInFinds = (years: number): Player => withHabits(sellOldStakes(years), buyFinds)

/** Puts at most this share of the firm into one find, and into all of them together four times as much. */
export const investSome =
  (share: number, years: number): Player =>
  (state) =>
    state.scouting.finds.reduce((next, find) => {
      const worth = getWorth(next)
      const best = getStakeOptions(next, find).findLast(({ amount }) => amount <= worth * share)
      return best && getStakesWorth(next, FIRM_ID) < worth * share * 3 ? attempt(next, investInFind(next, find.id, best.amount)) : next
    }, sellOldStakes(years)(state))

/** Sells a stake or a share that the player owns before the firm cannot pay its people. */
export const payDebts: Player = (state) => {
  if (state.accounts.firm.upkeep.unpaid <= 0) return state
  const [stake] = state.stakes.filter(({ accountId }) => accountId === FIRM_ID)
  if (stake) return attempt(state, sellStake(state, stake.companyId))
  return Object.keys(state.accounts.firm.holdings).reduce((next, id) => attempt(next, sellAsset(next, id, 'max')), state)
}

/** Like `investInFinds`, with everything else in one asset. */
export const followTips =
  (assetId: string, years: number): Player =>
  (state) => {
    state = sellOldStakes(years)(state)
    // The company of a stake went public.
    for (const id of Object.keys(state.accounts.firm.holdings)) {
      if (id !== assetId) state = attempt(state, sellAsset(state, id, 'max'))
    }
    if (state.scouting.finds.length > 0) {
      state = buyFinds(attempt(state, sellAsset(state, assetId, 'max')))
    }
    return attempt(state, buyAsset(state, assetId, 'max'))
  }

/**
 * Someone who has the game open beside other things. Every so many market days they look in and
 * do what the other player would, for a short while. A market day is a real second.
 */
export const looksIn =
  (player: Player, everyDays: number, staysDays: number): Player =>
  (state) =>
    Math.floor(state.tick / TICKS_PER_DAY) % everyDays < staysDays ? player(state) : state
