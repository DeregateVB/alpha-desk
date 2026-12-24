import { COURSES_BY_ID } from '../data/courses'
import { RULE_TEMPLATES_BY_ID } from '../data/automation'
import {
  CONTRACT_LIMITS,
  USUAL_FUND_NAME,
  FLEET_LIMITS,
  LOGISTICS_FIRM_FEE,
  FLOAT_OPTIONS,
  DEV_GAME_SPEEDS,
  LEADER_SPENDING,
  LISTING_FEE,
  MAX_AUTOMATION_RULES,
  MAX_COMPANY_NAME_LENGTH,
  MIN_SKILL,
  MIN_STAKE,
  STARTING_ORDERS,
  FOUNDER_TALENT,
  EXTRA_MONEY_SHARES,
  MARKETING_EFFORTS,
  NEW_BRAND,
  RESEARCH_EFFORTS,
  TICKS_PER_DAY,
  CLIENT_DISAPPOINTED_DAYS,
  CLIENT_RESULTS_KEPT,
  INSIGHT_FULL_DAYS,
  STARTUP_CASH,
  STARTUP_KNOWN,
} from '../data/config'
import type { WorldId } from '../data/tabs'
import { STARTUP_CUSTOMERS, STARTUP_PLACES, STARTUP_TOOLS } from '../data/startup'
import { CLIENT_TYPES_BY_ID } from '../data/clients'
import { EQUIPMENT_BY_ID } from '../data/equipment'
import { INDUSTRIES_BY_ID } from '../data/industries'
import { KEY_POSTS, KEY_POSTS_BY_ID } from '../data/keyPeople'
import { MINES_BY_ID } from '../data/mines'
import { ROLES } from '../data/roles'
import { REGIONS_BY_ID } from '../data/regions'
import { WISHES_BY_ID } from '../data/wishes'
import { SITE_TIERS_BY_ID } from '../data/sites'
import { SITE_UPGRADES_BY_ID } from '../data/siteUpgrades'
import type {
  AccountId,
  AfkRun,
  AssetDefinition,
  AssetId,
  AutomationRule,
  CashReserve,
  GoalArg,
  SavingsGoal,
  ClientJob,
  ClientResult,
  CompanyId,
  CompanyState,
  DepartmentId,
  FactorySite,
  FactoryState,
  RegionState,
  GameSpeed,
  GameState,
  GoodId,
  Holding,
  KeyPerson,
  OfficeState,
  RuleSettings,
  SkillPlan,
  StartupState,
  StaffAssignment,
  StaffMember,
  StaffRole,
  StaffSkill,
  Stake,
} from '../types/game'
import {
  createAccount,
  FIRM_ID,
  FUND_ID,
  getAccount,
  getClientAccountId,
  setAccount,
  getEmployer,
} from './accounts'
import { beginAfk, finishAfk } from './afk'
import { getSettingsError, renumber } from './automationRule'
import { createCompany, getLastingProfit } from './company'
import {
  getCrewOptions,
  getExtensionCost,
  getLeastSections,
  getLineBuildDays,
  getPayableSections,
  getUpgradeCost,
  planSections,
} from './construction'
import { DEPARTMENTS } from './departments'
import {
  countAllLines,
  createFactory,
  getBranch,
  getBranches,
  getBuiltArea,
  getOpenSections,
  getPlannedArea,
  getRetoolCost,
  getSiteBranch,
  getLineSlots,
  getSiteSlots,
  getListingProfit,
  getMainCompany,
  getPermitDays,
  getSiteTier,
} from './factory'
import { countAffordableLines, getLinesCost } from './linePrice'
import { getStartHelp, type StartNeed } from './startHelp'
import { hasAbility } from './abilities'
import { canServe, findJobOf, getClientAssignment, getPay, isThankful, getStanding, isOver } from './clients'
import { hasFocus, holdFocus, withWish } from './focus'
import { carryOut, getChoiceCost, getOpenQuestion, getPayer } from './eventChoiceStage'
import { createFund, getBenchmarkPrice, getFundOffer, payFees } from './fund'
import { getReserveError } from './reserve'
import { getSavings, isGoalKind, isSameGoal, readGoal, type GoalKindId } from './savings'
import { forgetInfluence } from './influence'
import { forgetMistakes } from './mistakes'
import { forgetProof } from './proof'
import { record } from './journal'
import {
  changeKeyPerson,
  createKeyPerson,
  getKeyHireCost,
  getKeyPeople,
  getKeyPersonIn,
  getKeyResetCost,
  isPlantSlot,
  findSeatSite,
  MANAGER_SLOT,
  setKeyPerson,
} from './keyPeople'
import { getApplicants, getCeoCandidates } from './candidates'
import { askFor, createMind } from './minds'
import { createTeam, getPlantLead, getPlantName, hasManager } from './plants'
import { hasFreeItemSlot, isInUse, putAway, putToUse, type ItemOwner } from './items'
import { getMarket } from './listings'
import { CEO_ROLE, createManagement, replaceCeo } from './management'
import { getMainGood } from './goods'
import { addSales, createLine, keepProducts } from './products'
import { getBranchLevel, getEntryLevel } from './research'
import { clampPrice } from './market'
import { getModifiers } from './modifiers'
import {
  countSeatedStaff,
  countTooMany,
  getFittingGear,
  getNextOfficeTier,
  getOfficeRefund,
  getOwnedLevel,
  getPreviousOfficeTier,
  getResaleValue,
  getSlotUsage,
  getStaffSlots,
  isInstalled,
  OFFICE_ACCOUNTS,
} from './office'
import { getFreeHolding, releasePositions, SHARE_ROUNDING } from './positions'
import { getJobSeekers, removeRecruit } from './recruits'
import {
  createRegionState,
  getRegionSites,
  getRegionState,
  getSlotRegion,
  getSlotRole,
  HOME_REGION,
} from './regions'
import { getFirstPlan, cleanPlan, findBranch, followPlan, forgetBranch, getNextSteps, getPointsIn, getResetCost, learnNext } from './skillTree'
import { parseSave } from './save'
import { withOfferedSpeed } from './devMode'
import { applyRescue, getRescueOffer } from './rescue'
import { getMaxStake } from './scouting'
import { forkRng } from './rng'
import { findStake, getStakeSaleValue } from './stakes'
import { canTeach, cleanLessons, getTeaching } from './experience'
import { getCourseProblem, startCourse } from './courses'
import { createStaffMember, getBreakError, isValidAssignment } from './staffMember'
import { createInitialState } from './state'
import { createLogisticsFirm, getLogisticsFirmPlan } from './logisticsFirm'
import { createBriefing } from './briefing'
import { createTalent } from './talents'
import { getHelpers } from './helpers'
import { hashText } from './rng'
import { createBrand, getBrandKind } from './brand'
import { createExtraMoney } from './extraMoney'
import { createContract, createMine, getContractOffers, getMineCost, isValidContractLimit } from './materials'
import {
  createStartupPerson,
  getDeposit,
  getHandCost,
  getKnownAfterMove,
  getNameHeadStart,
  getNextPlace,
  getStartupIndustry,
  isToolAvailable,
} from './startup'
import { closeCompany, delist, goPublic } from './stockMarket'
import {
  buysFrom,
  getSubsidiaries,
  getSupplies,
  getSaleValue,
  getTakeoverOffer,
  lowersQuality,
  withSupplier,
} from './subsidiaries'
import { getAvailableShares, getFloat } from './supply'
import { getOrderImpact, maxAffordableShares, quoteBuy, quoteSell } from './trading'
import { createWorkers } from './workforce'
import { changeOwner, getControl, PLAYER_ID } from './ownership'
import { isFeatureOn, isOn } from './switches'

/**
 * Every player-driven change to the game goes through here. Actions are pure:
 * they validate, then return a new state or an error, and never throw.
 */
export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string }
export type TradeQuantity = number | 'max'

const ok = (state: GameState): ActionResult => ({ ok: true, state })
const fail = (error: string): ActionResult => ({ ok: false, error })

/** For whatever `switches.ts` has turned off. */
const OFF = 'This is switched off for now.'
const isValidQuantity = (quantity: number) => Number.isFinite(quantity) && quantity > 0

export function buyAsset(
  state: GameState,
  assetId: AssetId,
  quantity: TradeQuantity,
  accountId: AccountId = FIRM_ID,
): ActionResult {
  const def = getMarket(state).byId.get(assetId)
  const asset = state.assets[assetId]
  if (!def || !asset) return fail('Unknown asset.')
  const account = getAccount(state, accountId)
  if (!account) return fail('Unknown account.')

  const mods = getModifiers(state)
  const float = getFloat(def)
  const available = getAvailableShares(state, def)
  if (available < SHARE_ROUNDING) return fail(`Nobody sells ${def.ticker} any more.`)
  const shares =
    quantity === 'max'
      ? Math.min(Math.floor(available), maxAffordableShares(asset.price, account.cash, mods, float))
      : quantity
  if (quantity === 'max' && shares === 0) return fail(`Not enough cash for 1 ${def.ticker}.`)
  if (!isValidQuantity(shares)) return fail('Enter a quantity above zero.')

  if (shares > available + SHARE_ROUNDING) {
    return fail(`Only ${Math.floor(available).toLocaleString('en-US')} ${def.ticker} are left to buy.`)
  }
  const quote = quoteBuy(asset.price, shares, mods, float)
  if (quote.total > account.cash) return fail(`Not enough cash for ${shares} ${def.ticker}.`)

  const held: Holding = account.holdings[assetId] ?? { shares: 0, costBasis: 0 }
  return ok(
    setAccount(movePrice(state, def, shares), {
      ...account,
      cash: account.cash - quote.total,
      holdings: {
        ...account.holdings,
        [assetId]: { shares: held.shares + shares, costBasis: held.costBasis + quote.total },
      },
      stats: { ...account.stats, totalFees: account.stats.totalFees + quote.fee },
    }),
  )
}

/** Sells the player's own shares. Those of a trader are not the player's to sell. */
export function sellAsset(
  state: GameState,
  assetId: AssetId,
  quantity: TradeQuantity,
  accountId: AccountId = FIRM_ID,
): ActionResult {
  const def = getMarket(state).byId.get(assetId)
  const asset = state.assets[assetId]
  if (!def || !asset) return fail('Unknown asset.')
  const account = getAccount(state, accountId)
  if (!account) return fail('Unknown account.')

  const held = getFreeHolding(state, account, assetId)
  if (!held) return fail(`You hold no ${def.ticker}.`)
  const shares = quantity === 'max' ? held.shares : quantity
  if (!isValidQuantity(shares)) return fail('Enter a quantity above zero.')
  if (shares > held.shares) return fail(`You hold fewer than ${shares} ${def.ticker}.`)

  return sellLot(state, assetId, shares, held.costBasis * (shares / held.shares), accountId)
}

/**
 * Sells shares with a known cost, whoever they belong to. For the desk: the
 * caller makes sure that they are its own.
 */
export function sellLot(
  state: GameState,
  assetId: AssetId,
  shares: number,
  costSold: number,
  accountId: AccountId,
): ActionResult {
  const account = getAccount(state, accountId)
  const def = getMarket(state).byId.get(assetId)
  const asset = state.assets[assetId]
  const held = account?.holdings[assetId]
  if (!def || !account || !asset || !held || !isValidQuantity(shares)) return fail('Nothing to sell.')
  if (shares > held.shares + SHARE_ROUNDING) return fail('There are not that many shares.')

  const quote = quoteSell(asset.price, shares, getModifiers(state), getFloat(def))
  const holdings = { ...account.holdings }
  if (held.shares - shares < SHARE_ROUNDING) delete holdings[assetId]
  else {
    holdings[assetId] = {
      shares: held.shares - shares,
      costBasis: Math.max(0, held.costBasis - costSold),
    }
  }

  return ok(
    setAccount(movePrice(state, def, -shares), {
      ...account,
      cash: account.cash + quote.total,
      holdings,
      stats: {
        ...account.stats,
        totalFees: account.stats.totalFees + quote.fee,
        realizedPnl: account.stats.realizedPnl + quote.total - costSold,
      },
    }),
  )
}

/** What an order leaves behind. Hardly anything for a large company. */
function movePrice(state: GameState, def: AssetDefinition, shares: number): GameState {
  const asset = state.assets[def.id]
  const impact = getOrderImpact(shares, getFloat(def))
  if (!asset || impact === 1) return state
  const price = clampPrice(def, asset.price * impact)
  return { ...state, assets: { ...state.assets, [def.id]: { ...asset, price } } }
}

/** What happens to the dividends of an account: more of the same shares, or cash. */
export function setReinvesting(state: GameState, accountId: AccountId, isOn: boolean): ActionResult {
  const account = getAccount(state, accountId)
  if (!account) return fail('Unknown account.')
  return ok(setAccount(state, { ...account, reinvestsDividends: isOn }))
}

/** Takes a cost from one account, or says no with the given reason. */
function pay(state: GameState, accountId: AccountId, cost: number, refusal: string): ActionResult {
  const account = getAccount(state, accountId)
  if (!account) return fail('Unknown account.')
  if (cost > account.cash) return fail(refusal)
  return ok(setAccount(state, { ...account, cash: account.cash - cost }))
}

const payFromFirm = (state: GameState, cost: number, refusal: string): ActionResult =>
  pay(state, FIRM_ID, cost, refusal)

export function hireStaff(state: GameState, candidateId: string): ActionResult {
  const colleague = state.staff.find((member) => member.id === candidateId)
  if (colleague) return fail(`${colleague.name} already works here.`)
  const candidate = getJobSeekers(state).find(({ person }) => person.id === candidateId)?.person
  if (!candidate) return fail('This person is not looking for a job.')
  if (countSeatedStaff(state) >= getStaffSlots(state)) {
    return fail('Every seat is taken. A bigger office has room for more people.')
  }
  const paid = payFromFirm(state, candidate.hireCost, `Not enough cash to hire ${candidate.name}.`)
  if (!paid.ok) return paid
  const person = {
    ...createStaffMember(candidate),
    skillPlan: getFirstPlan(state, candidate.role),
  }
  const next = removeRecruit({ ...paid.state, staff: [...state.staff, person] }, candidate.id)
  return ok(record(next, { kind: 'hired', subjectId: candidate.id, label: candidate.name }))
}

/**
 * Unpaid costs stay on the books, so firing someone does not cancel their wages.
 * The shares a trader bought stay too, and are the player's from then on.
 */
export function fireStaff(state: GameState, staffId: string): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  const job = findJobOf(state, staffId)
  const free = job ? finishJob(state, job, 0) : state
  const next = releasePositions(
    { ...free, staff: cleanLessons(free.staff.filter(({ id }) => id !== staffId)) },
    staffId,
  )
  return ok(record(forgetMistakes(forgetProof(forgetInfluence(next, staffId), staffId), staffId), { kind: 'left', subjectId: member.id, label: member.name }))
}

/**
 * Puts someone on one thing for good. In the game people choose for themselves, so this is
 * only for tests and the balance tool. See `suggestFocus` for what the player can do.
 */
export function assignStaff(
  state: GameState,
  staffId: string,
  assignment: StaffAssignment,
): ActionResult {
  if (!isValidAssignment(assignment, getMarket(state))) return fail('Unknown assignment.')
  const role = state.staff.find(({ id }) => id === staffId)?.role
  if (role && ROLES[role].isPost) return fail('This job always covers everything.')
  if (findJobOf(state, staffId)) return fail(ON_LOAN)
  return updateStaff(holdFocus(state, staffId), staffId, (member) => ({ ...member, assignment }))
}

/**
 * Lets a person work for another account in the same office, such as the hedge fund.
 * It pays the wage from then on. The shares a trader bought stay where they are.
 */
export function moveStaff(state: GameState, staffId: string, accountId: AccountId): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  if (findJobOf(state, staffId)) return fail(ON_LOAN)
  if (!OFFICE_ACCOUNTS.includes(member.accountId) || !OFFICE_ACCOUNTS.includes(accountId)) {
    return fail(`${member.name} cannot work there.`)
  }
  if (!getAccount(state, accountId)) return fail('You do not run a fund yet.')
  if (member.accountId === accountId) return fail(`${member.name} already works there.`)
  return updateStaff(releasePositions(state, staffId), staffId, (m) => ({ ...m, accountId }))
}

/** Share of the cash outside the reserve, plus their own trades, that a trader may invest. 0 = no new purchases. */
/** Asks someone to work on something. They still choose for themselves. Null takes the wish back. */
export function suggestFocus(
  state: GameState,
  staffId: string,
  wish: StaffAssignment | null,
): ActionResult {
  if (!isFeatureOn('ownFocus')) return fail(OFF)
  const member = state.staff.find(({ id }) => id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  if (!hasFocus(member)) return fail(`${member.name} works on everything at once.`)
  if (wish && !isValidAssignment(wish, getMarket(state))) return fail('Unknown assignment.')
  return ok(withWish(state, staffId, wish))
}

export function setTraderBudget(state: GameState, staffId: string, share: number): ActionResult {
  if (!Number.isFinite(share) || share < 0 || share > 1) return fail('Pick between 0% and 100%.')
  if (findJobOf(state, staffId)) return fail(ON_LOAN)
  return updateStaff(state, staffId, (member) => ({
    ...member,
    mandate: { ...member.mandate, budgetShare: share },
  }))
}

/** Lets a trader invest more than they handle well. Their trades get worse with it. */
export function setTraderStretch(state: GameState, staffId: string, stretch: boolean): ActionResult {
  if (findJobOf(state, staffId)) return fail(ON_LOAN)
  return updateStaff(state, staffId, (member) => ({
    ...member,
    mandate: { ...member.mandate, stretch },
  }))
}

/** When someone goes for a break without being asked, or everyone for null. 1: never before they burn out. */
export function setBreakAt(state: GameState, staffId: string | null, breakAt: number): ActionResult {
  if (!isFeatureOn('breaks')) return fail(OFF)
  const error = getBreakError(breakAt)
  if (error) return fail(error)
  if (staffId === null) {
    const staff = state.staff.map((member) => ({ ...member, mandate: { ...member.mandate, breakAt: undefined } }))
    return ok({ ...state, breakAt, staff })
  }
  return updateStaff(state, staffId, (member) => ({ ...member, mandate: { ...member.mandate, breakAt } }))
}

/** Cash of an account that traders and rules leave alone. */
export function setReserve(state: GameState, accountId: AccountId, reserve: CashReserve): ActionResult {
  const account = getAccount(state, accountId)
  if (!account) return fail('There is no such account.')
  const error = getReserveError(reserve)
  return error ? fail(error) : ok(setAccount(state, { ...account, reserve }))
}

// Savings ---------------------------------------------------------------------

/** How each kind of `GOAL_KINDS` is bought. */
const GOAL_ACTIONS: Record<GoalKindId, (state: GameState, args: readonly GoalArg[]) => ActionResult> = {
  office: upgradeOffice,
  gear: (state, [itemId]) => buyEquipment(state, String(itemId)),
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

export function toggleStaffRest(state: GameState, staffId: string): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (member?.burnedOut) return fail(`${member.name} is burned out and has to recover first.`)
  return updateStaff(state, staffId, (m) => ({ ...m, resting: !m.resting }))
}

/** Puts a personal item to use, or back in the drawer. */
export function toggleItem(state: GameState, staffId: string, itemId: string): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  const problem = getItemProblem(member, member.name, itemId)
  return problem ? fail(problem) : updateStaff(state, staffId, (m) => flipItem(m, itemId))
}

/** Why someone cannot put an item to use or away. */
function getItemProblem(owner: ItemOwner, name: string, itemId: string): string | null {
  if (!owner.items.includes(itemId)) return `${name} does not have this item.`
  return isInUse(owner, itemId) || hasFreeItemSlot(owner)
    ? null
    : `${name} has no free place for another item.`
}

const flipItem = <T extends ItemOwner>(owner: T, itemId: string): T =>
  isInUse(owner, itemId) ? putAway(owner, itemId) : putToUse(owner, itemId)

/** The same for someone who runs the factory. */
export function toggleKeyItem(
  state: GameState,
  slot: string,
  itemId: string,
  siteId?: number,
): ActionResult {
  const factory = getMainCompany(state)?.company.factory
  const person = factory && getKeyPersonIn(factory, slot, siteId)
  if (!person) return fail('Nobody has this job.')
  const problem = getItemProblem(person, person.name, itemId)
  if (problem) return fail(problem)
  return changeFactory(state, 0, (current) =>
    changeKeyPerson(current, slot, (p) => flipItem(p, itemId), siteId),
  )
}

/** Lets a person teach a colleague, or nobody. A student has one teacher, the latest. */
export function setStudent(
  state: GameState,
  teacherId: string,
  studentId: string | null,
): ActionResult {
  const teacher = state.staff.find(({ id }) => id === teacherId)
  if (!teacher) return fail('Nobody by that name works here.')
  if (studentId === null) return updateStaff(state, teacherId, (m) => ({ ...m, studentId: null }))
  const student = state.staff.find(({ id }) => id === studentId)
  if (!student) return fail('Nobody by that name works here.')
  if (getTeaching(teacher) === 0) return fail(`${teacher.name} cannot teach yet.`)
  if (!canTeach(teacher, student)) {
    return fail(`${teacher.name} can only teach someone with the same job and a lower level.`)
  }
  const staff = state.staff.map((m) => {
    if (m.id === teacherId) return { ...m, studentId }
    return m.studentId === studentId ? { ...m, studentId: null } : m
  })
  return ok({ ...state, staff })
}

/** Pays for a course that makes one skill better. */
export function takeCourse(state: GameState, staffId: string, courseId: string, skill: StaffSkill): ActionResult {
  if (!isFeatureOn('courses') || !isOn('course', courseId)) return fail(OFF)
  const member = state.staff.find(({ id }) => id === staffId)
  const course = COURSES_BY_ID.get(courseId)
  if (!member) return fail('Nobody by that name works here.')
  if (!course) return fail('There is no such course.')
  const problem = getCourseProblem(member, course, skill)
  if (problem) return fail(problem)
  const paid = pay(state, getEmployer(member.accountId), course.cost, 'Not enough cash for this course.')
  return paid.ok ? updateStaff(paid.state, staffId, (m) => startCourse(paid.state, m, course, skill)) : paid
}

/** Learns the next step of a branch. `stepId` picks one at a fork. */
export function learnSkill(
  state: GameState,
  staffId: string,
  branchId: string,
  stepId?: string,
): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  const branch = findBranch(member, branchId)
  if (!branch) return fail('Unknown branch.')
  if (getNextSteps(member, branch).length === 0) return fail(`${member.name} has learned all of ${branch.name}.`)
  const learned = learnNext(member, branch, stepId)
  if (!learned) return fail(`${member.name} needs more skill points.`)
  return updateStaff(state, staffId, () => learned)
}

/**
 * Gives the points of a branch back for money. The plan is switched off, because
 * it could spend them on the same branch at once.
 */
export function resetSkillBranch(state: GameState, staffId: string, branchId: string): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  const branch = findBranch(member, branchId)
  if (!branch) return fail('Unknown branch.')
  if (getPointsIn(member, branch) === 0) return fail(`${member.name} has not learned any of ${branch.name}.`)
  const cost = getResetCost(member, branch)
  const paid = pay(state, member.accountId, cost, `Not enough cash to reset ${branch.name}.`)
  if (!paid.ok) return paid
  return updateStaff(paid.state, staffId, (m) => ({ ...forgetBranch(m, branch), skillPlan: [] }))
}

/** Lets a person spend skill points on their own. An empty plan stops it. */
export function setSkillPlan(state: GameState, staffId: string, plan: SkillPlan): ActionResult {
  return updateStaff(state, staffId, (member) =>
    followPlan({ ...member, skillPlan: cleanPlan(plan, member) }),
  )
}

/** Whether people that the player hires from now on spend their skill points on their own. */
export const setNewLearnAlone = (state: GameState, learnAlone: boolean): ActionResult =>
  ok({ ...state, newLearnAlone: learnAlone })

/** Gives everyone of a role the same plan, and all who are hired later. */
export function setRoleSkillPlan(state: GameState, role: StaffRole, plan: SkillPlan): ActionResult {
  const skillPlan = cleanPlan(plan, { role })
  return ok({
    ...state,
    skillPlans: { ...state.skillPlans, [role]: skillPlan },
    staff: state.staff.map((member) =>
      member.role === role ? followPlan({ ...member, skillPlan: cleanPlan(plan, member) }) : member,
    ),
  })
}

function updateStaff(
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

/** Moves up one tier. Staff and equipment move along. */
export function upgradeOffice(state: GameState): ActionResult {
  const next = getNextOfficeTier(state)
  if (!next) return fail('You already have the best office.')
  const paid = payFromFirm(state, next.cost, `Not enough cash for the ${next.name}.`)
  if (!paid.ok) return paid
  const moved = { ...paid.state, office: { ...state.office, tierId: next.id } }
  return ok(record(moved, { kind: 'officeMoved', subjectId: next.id, label: next.name }))
}

/**
 * Moves down one tier and returns part of the price. Gear without a slot goes to
 * storage. Nobody is sent away: the player decides who leaves first.
 */
export function downgradeOffice(state: GameState): ActionResult {
  const previous = getPreviousOfficeTier(state)
  if (!previous) return fail('This is already the smallest office.')
  const tooMany = countTooMany(state, previous)
  if (tooMany > 0) {
    return fail(`The ${previous.name} has too few seats. ${tooMany} of your team must leave first.`)
  }
  const { firm } = state.accounts
  const moved = {
    ...setAccount(state, { ...firm, cash: firm.cash + getOfficeRefund(state) }),
    office: {
      ...state.office,
      tierId: previous.id,
      installedIds: getFittingGear(state, previous),
    },
  }
  return ok(record(moved, { kind: 'officeMoved', subjectId: previous.id, label: previous.name }))
}

/** The way back for a firm that has nothing left. */
export function takeRescueLoan(state: GameState): ActionResult {
  if (!isFeatureOn('rescueLoan')) return fail(OFF)
  const offer = getRescueOffer(state)
  if (offer) return ok(applyRescue(state, offer))
  return fail(state.rescue ? 'You already had a rescue loan.' : 'The bank only helps firms that are broke.')
}

/** Answers the question of an event in one world. `null` lets everything go on as usual. */
export function answerEvent(state: GameState, world: WorldId, optionId: string | null): ActionResult {
  const question = getOpenQuestion(state, world)
  if (!question) return fail('The event is over.')
  if (optionId === null) return ok(carryOut(state, world, null))
  const option = question.choice.options.find(({ id }) => id === optionId)
  const accountId = getPayer(state, world)
  const account = accountId && getAccount(state, accountId)
  if (!option || !account) return fail('Unknown option.')
  const cost = getChoiceCost(state, option.effects)
  if (cost > account.cash) return fail('Not enough cash.')
  return ok(carryOut(setAccount(state, { ...account, cash: account.cash - cost }), world, option))
}

/** Takes an analyst's advice and buys a part of an unknown company. */
export function investInFind(state: GameState, findId: number, amount: number): ActionResult {
  if (!isFeatureOn('hiddenGems')) return fail(OFF)
  const { scouting, accounts } = state
  const find = scouting.finds.find(({ id }) => id === findId)
  const company = find && state.companies[find.companyId]
  if (!find || !company) return fail('The owners no longer wait for an answer.')
  if (findStake(state, find.companyId, FIRM_ID)) return fail(`You already own a part of ${company.name}.`)
  if (!isValidQuantity(amount) || amount < MIN_STAKE) {
    return fail(`The owners want at least $${MIN_STAKE}.`)
  }
  if (amount > accounts.firm.cash) return fail('Not enough cash.')
  if (amount > getMaxStake(state, find)) return fail('That is too much for one unknown company.')

  const stake: Stake = {
    companyId: find.companyId,
    name: company.name,
    accountId: FIRM_ID,
    share: amount / find.asked,
    paid: amount,
    boughtTick: state.tick,
    foundBy: find.analystName,
    history: [],
  }
  const paid = setAccount(state, { ...accounts.firm, cash: accounts.firm.cash - amount })
  return ok({
    ...paid,
    stakes: [...state.stakes, stake],
    scouting: { ...scouting, finds: scouting.finds.filter(({ id }) => id !== findId) },
  })
}

/** Turns a find down for good. */
export function declineFind(state: GameState, findId: number): ActionResult {
  const { scouting } = state
  const find = scouting.finds.find(({ id }) => id === findId)
  if (!find) return fail('This offer is already gone.')
  return ok({
    ...state,
    scouting: {
      ...scouting,
      finds: scouting.finds.filter(({ id }) => id !== findId),
      declined: [...scouting.declined, find.companyId],
    },
  })
}

/** Sells a whole stake to other investors. */
export function sellStake(
  state: GameState,
  companyId: CompanyId,
  accountId: AccountId = FIRM_ID,
): ActionResult {
  const stake = findStake(state, companyId, accountId)
  const account = getAccount(state, accountId)
  if (!stake || !account) return fail('You own no part of this company.')
  const received = getStakeSaleValue(state, stake)
  if (received <= 0) return fail(`Nobody wants a part of ${stake.name} while it loses money.`)
  const sold = setAccount(state, {
    ...account,
    cash: account.cash + received,
    stats: { ...account.stats, realizedPnl: account.stats.realizedPnl + received - stake.paid },
  })
  return ok({ ...sold, stakes: state.stakes.filter((other) => other !== stake) })
}

/**
 * Buys an item, or the next level of an item the player owns. A new item is
 * installed at once if it fits, and otherwise goes to storage.
 */
export function buyEquipment(state: GameState, itemId: string): ActionResult {
  if (!(isFeatureOn('equipment') && isOn('equipment', itemId))) return fail(OFF)
  const item = EQUIPMENT_BY_ID.get(itemId)
  if (!item) return fail('Unknown equipment.')
  const level = getOwnedLevel(state, itemId)
  const next = item.levels[level]
  if (!next) return fail(`${item.name} is already at the top level.`)
  const paid = payFromFirm(state, next.cost, `Not enough cash for ${item.name} level ${level + 1}.`)
  if (!paid.ok) return paid

  const { owned, installedIds } = state.office
  const { used, total } = getSlotUsage(state)
  const office: OfficeState =
    level > 0
      ? {
          ...state.office,
          owned: owned.map((o) => (o.itemId === itemId ? { ...o, level: level + 1 } : o)),
        }
      : {
          ...state.office,
          owned: [...owned, { itemId, level: 1 }],
          installedIds: used + item.slots <= total ? [...installedIds, itemId] : installedIds,
        }
  return ok({ ...paid.state, office })
}

export function toggleEquipmentInstalled(state: GameState, itemId: string): ActionResult {
  const item = EQUIPMENT_BY_ID.get(itemId)
  if (!item) return fail('Unknown equipment.')
  if (getOwnedLevel(state, itemId) === 0) return fail(`You do not own ${item.name}.`)

  const { installedIds } = state.office
  if (isInstalled(state, itemId)) {
    return ok({
      ...state,
      office: { ...state.office, installedIds: installedIds.filter((id) => id !== itemId) },
    })
  }
  const { used, total } = getSlotUsage(state)
  if (used + item.slots > total) return fail(`Not enough free slots for ${item.name}.`)
  return ok({ ...state, office: { ...state.office, installedIds: [...installedIds, itemId] } })
}

export function sellEquipment(state: GameState, itemId: string): ActionResult {
  const item = EQUIPMENT_BY_ID.get(itemId)
  if (!item) return fail('Unknown equipment.')
  const level = getOwnedLevel(state, itemId)
  if (level === 0) return fail(`You do not own ${item.name}.`)
  const { firm } = state.accounts
  return ok({
    ...setAccount(state, { ...firm, cash: firm.cash + getResaleValue(item, level) }),
    office: {
      ...state.office,
      owned: state.office.owned.filter((o) => o.itemId !== itemId),
      installedIds: state.office.installedIds.filter((id) => id !== itemId),
    },
  })
}

/** Adds a ready-made rule at the bottom of the stack, switched off. */
export function addAutomationRule(state: GameState, templateId: string): ActionResult {
  if (!isFeatureOn('automation')) return fail(OFF)
  const template = RULE_TEMPLATES_BY_ID.get(templateId)
  if (!template) return fail('Unknown rule template.')
  const { rules, log } = state.automation
  if (rules.length >= MAX_AUTOMATION_RULES) {
    return fail(`You can have up to ${MAX_AUTOMATION_RULES} rules. Delete one first.`)
  }
  // Past every id in use, and past those of deleted rules still in the log.
  const numbers = [...rules.map((r) => r.id), ...log.map((entry) => entry.ruleId)]
    .map((id) => Number(id.replace('rule-', '')))
    .filter(Number.isInteger)
  const rule: AutomationRule = {
    ...template.settings,
    id: `rule-${Math.max(0, ...numbers) + 1}`,
    accountId: FIRM_ID,
    enabled: false,
    priority: rules.length + 1,
    lastTriggeredTick: null,
    lastRegimeTick: null,
    runs: 0,
  }
  return setRules(state, [...rules, rule])
}

export function toggleAutomationRule(state: GameState, ruleId: string): ActionResult {
  return changeRule(state, ruleId, (rule) => ({ ...rule, enabled: !rule.enabled }))
}

/** Swaps a rule with the one above or below it. */
export function reorderAutomationRule(
  state: GameState,
  ruleId: string,
  direction: 'up' | 'down',
): ActionResult {
  const rules = [...state.automation.rules]
  const from = rules.findIndex((rule) => rule.id === ruleId)
  const to = direction === 'up' ? from - 1 : from + 1
  const [moved, other] = [rules[from], rules[to]]
  if (!moved) return fail('Unknown rule.')
  if (!other) return fail(`This rule is already at the ${direction === 'up' ? 'top' : 'bottom'}.`)
  rules[from] = other
  rules[to] = moved
  return setRules(state, rules)
}

export function updateAutomationRuleThreshold(
  state: GameState,
  ruleId: string,
  threshold: number,
): ActionResult {
  return updateAutomationRule(state, ruleId, { threshold })
}

/** Changes any settings except the trigger, which decides what the others mean. */
export function updateAutomationRule(
  state: GameState,
  ruleId: string,
  changes: Partial<Omit<RuleSettings, 'triggerType'>>,
): ActionResult {
  const rule = state.automation.rules.find((r) => r.id === ruleId)
  if (!rule) return fail('Unknown rule.')
  const changed = { ...rule, ...changes }
  const error = getSettingsError(changed, getMarket(state))
  return error ? fail(error) : changeRule(state, ruleId, () => changed)
}

export function deleteAutomationRule(state: GameState, ruleId: string): ActionResult {
  const rules = state.automation.rules.filter((rule) => rule.id !== ruleId)
  if (rules.length === state.automation.rules.length) return fail('Unknown rule.')
  return setRules(state, rules)
}

function changeRule(
  state: GameState,
  ruleId: string,
  change: (rule: AutomationRule) => AutomationRule,
): ActionResult {
  const { rules } = state.automation
  if (!rules.some((rule) => rule.id === ruleId)) return fail('Unknown rule.')
  return setRules(state, rules.map((rule) => (rule.id === ruleId ? change(rule) : rule)))
}

const setRules = (state: GameState, rules: readonly AutomationRule[]): ActionResult =>
  ok({ ...state, automation: { ...state.automation, rules: renumber(rules) } })

// The road into the game ----------------------------------------------------------

/** Hides the next goal of a world, or shows it again. */
export function setRoadHidden(state: GameState, world: WorldId, isHidden: boolean): ActionResult {
  const others = state.hiddenRoads.filter((id) => id !== world)
  return ok({ ...state, hiddenRoads: isHidden ? [...others, world] : others })
}

// The small beginning ------------------------------------------------------------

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

/**
 * Starts the player's own company. Its only money is a loan from the bank, so the
 * trading firm neither pays for it nor gets anything out of it.
 */
export function foundCompany(
  state: GameState,
  industryId: string,
  name: string,
  /** What it makes first, in an industry with several products. */
  productId?: GoodId,
): ActionResult {
  if (!(isFeatureOn('ownCompany') && isOn('industry', industryId))) return fail(OFF)
  const industry = INDUSTRIES_BY_ID.get(industryId)
  if (!industry) return fail('Unknown industry.')
  if (getMainCompany(state)) return fail('You already run a company.')
  const cleanName = name.trim().slice(0, MAX_COMPANY_NAME_LENGTH)
  if (!cleanName) return fail('Give your company a name.')

  const branches = getBranches(industry)
  const branch = productId ? branches.find((entry) => entry.goodId === productId) : branches[0]
  if (!branch) return fail('Unknown product.')
  const { goodId, netMargin, line } = branch
  const id = `own-${state.tick}`
  const plain = createCompany(cleanName, {
    productId: goodId,
    revenueAnnual: line.revenueAnnual * STARTING_ORDERS,
    netMargin,
  })
  const level = getEntryLevel(state.goods, goodId, FOUNDER_TALENT)
  const company: CompanyState = {
    ...plain,
    lines: plain.lines.map((product) => ({ ...product, netMargin, quality: level, technology: level })),
    ownerId: PLAYER_ID,
    workers: createWorkers(0),
    brand: createBrand(NEW_BRAND),
    factory: createFactory(industry),
  }
  const next: GameState = {
    ...state,
    companies: { ...state.companies, [id]: company },
    accounts: { ...state.accounts, [id]: createAccount(id, cleanName, industry.foundingLoan) },
  }
  return ok(record(next, { kind: 'founded', subjectId: id, label: cleanName }))
}

/** How much the player's company spends to be known. 1 = the usual amount. */
export function setMarketing(state: GameState, effort: number): ActionResult {
  if (!isFeatureOn('brands')) return fail(OFF)
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  if (!MARKETING_EFFORTS.includes(effort)) return fail('Pick one of the amounts.')
  if (getBrandKind(main.company) !== 'brand') return fail('A supplier is chosen by its goods.')
  return changeMain(state, (company) => ({
    ...company,
    brand: { ...(company.brand ?? createBrand()), effort },
  }))
}

/** Gives up the player's company with everything it has and owes. Another can follow. */
export function closeOwnCompany(state: GameState): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  const closed = closeCompany(state, main.id)
  const accounts = { ...closed.accounts }
  delete accounts[main.id]
  return ok({ ...closed, accounts })
}

/**
 * Lists the player's company and sells a part of it to investors. They pay into the
 * company's own account. It happens once, at the price that its results are worth. If
 * more shares are ever sold later, leave out what scarcity adds to the price, or the
 * trading firm could pay for the factory by bidding it up.
 */
export function listOwnCompany(state: GameState, share: number): ActionResult {
  const main = getMainCompany(state)
  const account = main && getAccount(state, main.id)
  if (!main || !account) return fail(NO_COMPANY)
  if (!FLOAT_OPTIONS.includes(share)) return fail('Pick how much of the company to sell.')
  if (getLastingProfit(state, main.company) < getListingProfit(main.factory)) {
    return fail('Investors want to see more profit first.')
  }
  const listed = goPublic(state, main.id, share)
  if (!listed.ok) return listed
  const cash = account.cash + getListingValue(listed.state, main.id) * (1 - LISTING_FEE)
  return ok(setAccount(listed.state, { ...account, cash }))
}

/** What all shares of a stock that can be traded cost together. */
function getListingValue(state: GameState, id: CompanyId): number {
  const def = getMarket(state).byId.get(id)
  return def ? getFloat(def) * (state.assets[id]?.price ?? 0) : 0
}

/** `productId` is what the site will make. Missing: what the company makes most. */
export function applyForPermit(
  state: GameState,
  tierId: string,
  regionId: string = HOME_REGION.id,
  productId?: GoodId,
): ActionResult {
  const tier = SITE_TIERS_BY_ID.get(tierId)
  const region = REGIONS_BY_ID.get(regionId)
  const main = getMainCompany(state)
  if (!tier || !region) return fail('Unknown site or region.')
  if (!main) return fail(NO_COMPANY)
  const branch = getBranch(main.factory, productId ?? getMainGood(main.company))
  if (productId && branch.goodId !== productId) return fail('Your industry does not make this.')
  return changeFactory(state, tier.permitFee, (factory) => {
    if (getLineSlots(branch, tier) < 1) return `A ${tier.name} is too small for your lines.`
    const site: FactorySite = {
      id: Math.max(0, ...factory.sites.map(({ id }) => id)) + 1,
      tierId,
      regionId,
      productId: branch.goodId,
      status: 'applied',
      permitTick: state.tick + getPermitDays(factory, tier, region) * TICKS_PER_DAY,
      lines: 0,
      building: [],
      usedTo: 0,
      upgrades: [],
      team: createTeam(),
    }
    return { ...factory, sites: [...factory.sites, site] }
  })
}

/**
 * Lets a site make another product of the industry. It is free as long as there are no
 * lines. A product that no site makes any more is given up, with its customers.
 */
export function setSiteProduct(state: GameState, siteId: number, productId: GoodId): ActionResult {
  const main = getMainCompany(state)
  const site = findSite(state, siteId)
  if (!main || !site) return fail('Unknown site.')
  const branch = getBranch(main.factory, productId)
  if (branch.goodId !== productId) return fail('Your industry does not make this.')
  if (getSiteBranch(main.factory, site).goodId === productId) return fail('This site makes that already.')
  const count = countAllLines(site)
  const readyTick = state.tick + getLineBuildDays(main.factory, branch) * TICKS_PER_DAY
  const changed: FactorySite = {
    ...site,
    productId,
    lines: 0,
    building: Array.from({ length: count }, () => readyTick),
  }
  // Before anything stands there, it only has to fit on what comes first.
  const area = getBuiltArea(site) || getPlannedArea(site) || getSiteTier(site).area
  const slots = getSiteSlots(main.factory, changed, area)
  if (slots < Math.max(1, count)) {
    return fail(slots < 1 ? 'This site is too small for that.' : `Only ${slots} of these lines fit here.`)
  }
  const retooled = changeFactory(state, getRetoolCost(site, branch), (factory) =>
    changeSite(factory, changed),
  )
  if (!retooled.ok) return retooled
  return changeMain(retooled.state, (company) => {
    const { factory } = company
    const isMade = (goodId: GoodId) =>
      factory?.sites.some((other) => getSiteBranch(factory, other).goodId === goodId) ?? false
    if (company.lines.some(({ goodId }) => isMade(goodId))) return keepProducts(company, isMade)
    // The only product was given up, so the next one starts with the first orders.
    const orders = branch.line.revenueAnnual * STARTING_ORDERS
    const level = getBranchLevel(state.goods, company, productId)
    const line = createLine(company, productId, branch.netMargin, level)
    return keepProducts(addSales(company, line, orders, orders), isMade)
  })
}

/**
 * Pays for more sections of a site, which are built one after the other. The first order
 * needs at least enough for one line. `max` is as much as is allowed and can be paid.
 * `crews` is one of `getCrewOptions`: more of them are faster and dearer.
 */
export function buildSections(
  state: GameState,
  siteId: number,
  quantity: TradeQuantity,
  crews = 1,
): ActionResult {
  const crew = getCrewOptions().find((option) => option.crews === crews)
  if (!crew) return fail('Nobody offers that many crews.')
  const main = getMainCompany(state)
  const site = findSite(state, siteId)
  if (!main || !site) return fail('Unknown site.')
  if (site.status === 'applied') return fail('The permit has not arrived yet.')
  const open = getOpenSections(site)
  if (open < 1) return fail('The permit does not allow more.')
  const least = getLeastSections(main, site)
  const count =
    quantity === 'max'
      ? Math.max(least, getPayableSections(state, main, site, getAccount(state, main.id)?.cash ?? 0, crew))
      : quantity
  if (!Number.isInteger(count) || count < 1) return fail('Enter a whole number above zero.')
  if (count < least) return fail(`One line needs ${least} sections.`)
  if (count > open) return fail(`The permit only allows ${open} more.`)
  const need = count === least ? 'building' : null
  return startFactory(state, need, getExtensionCost(state, main, site, count, crew), (factory) =>
    changeSite(factory, {
      ...site,
      status: site.status === 'permitted' ? 'building' : site.status,
      area: getBuiltArea(site),
      sections: [...(site.sections ?? []), ...planSections(state, main, site, count, crew)],
    }),
  )
}

/** `max` buys as many lines as fit on the site and can be paid. */
export function buyLines(state: GameState, siteId: number, quantity: TradeQuantity): ActionResult {
  const main = getMainCompany(state)
  const site = findSite(state, siteId)
  if (!main || !site) return fail('Unknown site.')
  if (site.status !== 'open') return fail('This site is not open yet.')
  const branch = getSiteBranch(main.factory, site)
  const room = getSiteSlots(main.factory, site) - countAllLines(site)
  if (room < 1) return fail('This site is full.')
  const cash = getAccount(state, main.id)?.cash ?? 0
  const count = quantity === 'max' ? Math.max(1, countAffordableLines(main.factory, site, cash, room)) : quantity
  if (!Number.isInteger(count) || count < 1) return fail('Enter a whole number above zero.')
  if (count > room) return fail(`This site only has room for ${room} more.`)
  const readyTick = state.tick + getLineBuildDays(main.factory, branch) * TICKS_PER_DAY
  const added = Array.from({ length: count }, () => readyTick)
  return startFactory(state, count === 1 ? 'line' : null, getLinesCost(main.factory, site, count), (factory) =>
    changeSite(factory, { ...site, building: [...site.building, ...added] }),
  )
}

/** Adds an upgrade to an open site, if the lines leave enough space for it. */
export function buySiteUpgrade(state: GameState, siteId: number, upgradeId: string): ActionResult {
  if (!isOn('siteUpgrade', upgradeId)) return fail(OFF)
  const site = findSite(state, siteId)
  const upgrade = SITE_UPGRADES_BY_ID.get(upgradeId)
  const main = getMainCompany(state)
  if (!main || !site || !upgrade) return fail('Unknown site or upgrade.')
  if (site.status !== 'open') return fail('This site is not open yet.')
  if (site.upgrades.includes(upgradeId)) return fail('This site has that already.')
  return changeFactory(state, getUpgradeCost(state, main, site, upgrade), (factory) => {
    const changed = { ...site, upgrades: [...site.upgrades, upgradeId] }
    return countAllLines(site) > getSiteSlots(factory, changed)
      ? 'The lines leave no space for this.'
      : changeSite(factory, changed)
  })
}

/** Gives the space back, but no money. */
export function removeSiteUpgrade(state: GameState, siteId: number, upgradeId: string): ActionResult {
  const site = findSite(state, siteId)
  if (!site?.upgrades.includes(upgradeId)) return fail('This site does not have that.')
  return changeFactory(state, 0, (factory) => {
    const changed = { ...site, upgrades: site.upgrades.filter((id) => id !== upgradeId) }
    return countAllLines(site) > getSiteSlots(factory, changed)
      ? 'There are lines in that space.'
      : changeSite(factory, changed)
  })
}

/**
 * People in the factory. `slot` is a job, or `MANAGER_SLOT`. `siteId` is the plant, for jobs
 * that every plant has, and the main plant if it is missing.
 */

/** Hires a manager, who takes the place of the one before, and does every job that is vacant. */
export function hireManager(state: GameState, managerId: string, siteId?: number): ActionResult {
  const hired = employ(state, MANAGER_SLOT, managerId, siteId)
  if (!hired.ok) return hired
  return changeMain(hired.state, (company) => {
    const departments = { ...company.departments }
    for (const { id } of DEPARTMENTS) departments[id] ??= { skill: MIN_SKILL, budgetAnnual: 0, fund: 0 }
    return { ...company, departments }
  })
}

/** Gives a job to someone, who takes the place of whoever had it. Leaders of regions too. */
export function hireKeyPerson(
  state: GameState,
  postId: string,
  personId: string,
  siteId?: number,
): ActionResult {
  const main = getMainCompany(state)
  const region = getSlotRegion(postId)
  if (main && region) {
    return getRegionSites(main.factory, region).some(({ status }) => status === 'open')
      ? employ(state, postId, personId)
      : fail(`Build a plant in the ${region.name} first.`)
  }
  const post = KEY_POSTS_BY_ID.get(postId)
  if (!main || !post) return fail('Unknown job.')
  const site = findSeatSite(main.factory, siteId)
  const isLed = site && post.scope === 'plant' ? getPlantLead(main.factory, site) : hasManager(main.factory)
  if (!isLed) return fail('Hire a factory manager first.')
  return employ(state, postId, personId, siteId)
}

function employ(state: GameState, slot: string, personId: string, siteId?: number): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  if (isPlantSlot(slot) && findSeatSite(main.factory, siteId)?.status !== 'open') {
    return fail('Build the plant first.')
  }
  const colleague = getKeyPeople(main.factory).find(({ id }) => id === personId)
  if (colleague) return fail(`${colleague.name} already works here.`)
  const person = getApplicants(state, slot, siteId).find(({ id }) => id === personId)
  if (!person) return fail('Unknown candidate.')
  const role = getSlotRole(slot)
  const cost = getKeyHireCost(person, role)
  return startFactory(state, slot === MANAGER_SLOT ? 'manager' : null, cost, (factory) =>
    setKeyPerson(factory, slot, siteId, {
      ...createKeyPerson(person, role),
      skillPlan: getFirstPlan(state, role),
    }),
  )
}

/** Asks the leader of a region for something. They listen as far as they trust the player. */
export function setLeaderWish(state: GameState, regionId: string, wishId: string | null): ActionResult {
  if (wishId !== null && !WISHES_BY_ID.has(wishId)) return fail('Unknown wish.')
  return changeRegion(state, regionId, (region) => {
    const { leader } = region
    if (!leader) return 'Nobody leads this region.'
    const mind = leader.mind ?? createMind()
    return mind.wishId === wishId ? region : { ...region, leader: { ...leader, mind: askFor(mind, wishId) } }
  })
}

/** How much of the company's cash a leader may spend on lines at once. */
export const setLeaderSpending = (state: GameState, regionId: string, share: number): ActionResult =>
  LEADER_SPENDING.includes(share)
    ? changeRegion(state, regionId, (region) => ({ ...region, spending: share }))
    : fail('Pick one of the shares.')

function changeRegion(
  state: GameState,
  regionId: string,
  change: (region: RegionState) => RegionState | string,
): ActionResult {
  const region = REGIONS_BY_ID.get(regionId)
  if (!region) return fail('Unknown region.')
  return changeFactory(state, 0, (factory) => {
    const changed = change(getRegionState(factory, region) ?? createRegionState(region))
    return typeof changed === 'string'
      ? changed
      : { ...factory, regions: { ...factory.regions, [region.id]: changed } }
  })
}

/** From then on the factory manager does the job on the side again. A region goes on without a leader. */
export function dismissKeyPerson(state: GameState, slot: string, siteId?: number): ActionResult {
  return changeFactory(state, 0, (factory) =>
    slot !== MANAGER_SLOT && getKeyPersonIn(factory, slot, siteId)
      ? setKeyPerson(factory, slot, siteId, null)
      : 'Nobody has this job.',
  )
}

/** Sends someone to do the same job at another plant. Whoever has it there comes back in exchange. */
export function moveKeyPerson(
  state: GameState,
  slot: string,
  fromId: number,
  toId: number,
): ActionResult {
  return changeFactory(state, 0, (factory) => {
    const person = getKeyPersonIn(factory, slot, fromId)
    if (!person || !isPlantSlot(slot)) return 'Nobody has this job.'
    const target = findSeatSite(factory, toId)
    if (!target || fromId === toId) return 'Pick another plant.'
    if (target.status !== 'open') return `${getPlantName(target)} is not built yet.`
    const other = getKeyPersonIn(factory, slot, toId) ?? null
    return setKeyPerson(setKeyPerson(factory, slot, fromId, other), slot, toId, person)
  })
}

/** Learns the next step of a branch. */
export function learnKeySkill(
  state: GameState,
  slot: string,
  branchId: string,
  siteId?: number,
  stepId?: string,
): ActionResult {
  return changeFactory(state, 0, (factory) => {
    const person = getKeyPersonIn(factory, slot, siteId)
    const branch = person && findBranch(person, branchId)
    if (!person || !branch) return 'Unknown person or branch.'
    if (getNextSteps(person, branch).length === 0) return `${person.name} has learned all of ${branch.name}.`
    const learned = learnNext(person, branch, stepId)
    return learned
      ? changeKeyPerson(factory, slot, () => learned, siteId)
      : `${person.name} needs more skill points.`
  })
}

/** Gives the points of a branch back, paid by the company. Switches the plan off, as for staff. */
export function resetKeySkillBranch(
  state: GameState,
  slot: string,
  branchId: string,
  siteId?: number,
): ActionResult {
  const main = getMainCompany(state)
  const person = main && getKeyPersonIn(main.factory, slot, siteId)
  const branch = person && findBranch(person, branchId)
  if (!person || !branch) return fail('Unknown person or branch.')
  if (getPointsIn(person, branch) === 0) return fail(`${person.name} has not learned any of ${branch.name}.`)
  return changeFactory(state, getKeyResetCost(person, branch), (factory) =>
    changeKeyPerson(factory, slot, (who) => ({ ...forgetBranch(who, branch), skillPlan: [] }), siteId),
  )
}

/** Lets a key person spend skill points on their own. An empty plan stops it. */
export function setKeySkillPlan(
  state: GameState,
  slot: string,
  plan: SkillPlan,
  siteId?: number,
): ActionResult {
  return changeFactory(state, 0, (factory) =>
    changeKeyPerson(
      factory,
      slot,
      (person) => followPlan({ ...person, skillPlan: cleanPlan(plan, person) }),
      siteId,
    ),
  )
}

export function setDepartmentBudget(
  state: GameState,
  departmentId: DepartmentId,
  budgetAnnual: number,
): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  if (!Number.isFinite(budgetAnnual) || budgetAnnual < 0) return fail('Pick a budget of zero or more.')
  const department = main.company.departments[departmentId]
  if (!department) return fail('Nobody leads this department yet.')
  return changeMain(state, (company) => ({
    ...company,
    departments: { ...company.departments, [departmentId]: { ...department, budgetAnnual } },
  }))
}

/** How much a department does whose budget follows the size of the company. 1 = what is usual. */
export function setDepartmentEffort(
  state: GameState,
  departmentId: DepartmentId,
  effort: number,
): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  if (!RESEARCH_EFFORTS.includes(effort)) return fail('Pick one of the efforts.')
  const department = main.company.departments[departmentId]
  if (!department) return fail('Nobody leads this department yet.')
  if (!DEPARTMENTS.find(({ id }) => id === departmentId)?.getUsualBudget) {
    return fail('This department needs no effort.')
  }
  return changeMain(state, (company) => ({
    ...company,
    departments: { ...company.departments, [departmentId]: { ...department, effort } },
  }))
}

/** Pays back as much as `amount`, up to all that is owed. */
export function repayLoan(state: GameState, amount: number): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  if (!isValidQuantity(amount)) return fail('Enter an amount above zero.')
  const paid = Math.min(amount, main.factory.loan)
  if (paid <= 0) return fail('There is no loan to pay back.')
  return changeFactory(state, paid, (factory) => ({ ...factory, loan: factory.loan - paid }))
}

/** How much of its shipping the company may do with own trucks. The officer buys them. */
export function setFleetLimit(state: GameState, limit: number): ActionResult {
  if (!FLEET_LIMITS.includes(limit)) return fail('Pick one of the shares.')
  return changeFactory(state, 0, (factory) => ({ ...factory, fleet: { ...factory.fleet, limit } }))
}

const NO_COMPANY = 'You do not run a company yet.'

const findSite = (state: GameState, siteId: number): FactorySite | undefined =>
  getMainCompany(state)?.factory.sites.find(({ id }) => id === siteId)

const changeSite = (factory: FactoryState, site: FactorySite): FactoryState => ({
  ...factory,
  sites: factory.sites.map((other) => (other.id === site.id ? site : other)),
})

/**
 * Changes the player's factory for a price, paid from the company's own account.
 * `change` may refuse with a reason.
 */
function changeFactory(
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
function startFactory(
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

function changeMain(state: GameState, change: (company: CompanyState) => CompanyState): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  const companies: Record<CompanyId, CompanyState> = {
    ...state.companies,
    [main.id]: change(main.company),
  }
  return ok({ ...state, companies })
}

// Subsidiaries ----------------------------------------------------------------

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
    ...createManagement(id, offer.company.leader, state.tick, seed),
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

const NO_SUBSIDIARY = 'This company does not belong to you.'

const findSubsidiary = ({ companies }: GameState, id: CompanyId): CompanyState | undefined =>
  Object.hasOwn(companies, id) && getControl(companies, id) === 'subsidiary' ? companies[id] : undefined

const setCompany = (state: GameState, id: CompanyId, company: CompanyState): ActionResult =>
  ok({ ...state, companies: { ...state.companies, [id]: company } })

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

/** Opens the player's hedge fund. Investors bring its money, and the firm pays for the licence. */
export function openFund(state: GameState, name: string): ActionResult {
  if (!isFeatureOn('hedgeFund')) return fail(OFF)
  if (state.fund) return fail('You already run a fund.')
  const { isTrusted, money, licence } = getFundOffer(state)
  if (!isTrusted) return fail('Your firm is too small. Investors want to see more success first.')
  const cleanName = name.trim().slice(0, MAX_COMPANY_NAME_LENGTH)
  if (!cleanName) return fail('Give your fund a name.')
  const paid = payFromFirm(state, licence, 'Not enough cash for the licence.')
  if (!paid.ok) return paid
  const account = createAccount(FUND_ID, cleanName, money)
  const next = { ...setAccount(paid.state, account), fund: createFund(state, money) }
  return ok(record(next, { kind: 'fundOpened', subjectId: FUND_ID, label: cleanName }))
}

/**
 * Sells everything and gives investors what is left after fees. The team goes back to
 * the firm. Also how a fund ends that investors have left.
 */
export function closeFund(state: GameState): ActionResult {
  const name = getAccount(state, FUND_ID)?.name
  if (!state.fund || name === undefined) return fail('You do not run a fund.')
  const team = state.staff.filter((member) => member.accountId === FUND_ID)
  const sold = sellUnmanaged(team.reduce((next, { id }) => releasePositions(next, id), state), FUND_ID)
  const paid = payFees(sold)
  const accounts = { ...paid.accounts }
  delete accounts[FUND_ID]
  const next: GameState = {
    ...paid,
    accounts,
    fund: null,
    staff: paid.staff.map((m) => (m.accountId === FUND_ID ? { ...m, accountId: FIRM_ID } : m)),
  }
  return ok(record(next, { kind: 'fundClosed', subjectId: FUND_ID, label: `${name} has closed` }))
}

/** Sells all shares of an account that no trader looks after. */
export function sellUnmanaged(state: GameState, accountId: AccountId): GameState {
  return Object.keys(getAccount(state, accountId)?.holdings ?? {}).reduce((next, assetId) => {
    const sold = sellAsset(next, assetId, 'max', accountId)
    return sold.ok ? sold.state : next
  }, state)
}

// Clients of the trading firm ---------------------------------------------------------------

const ON_LOAN = 'This trader works for a client until the job is done.'

/**
 * Lends a trader of the firm to a client. The client's money gets an account of its own,
 * and the trader works with all of it. Their trades for the firm wait until they are back.
 */
export function acceptClient(state: GameState, offerId: number, staffId: string): ActionResult {
  if (!isFeatureOn('clients')) return fail(OFF)
  const { clients } = state
  const offer = clients.offers.find(({ id }) => id === offerId)
  const type = offer && CLIENT_TYPES_BY_ID.get(offer.typeId)
  if (!offer || !type) return fail('This client no longer waits for an answer.')
  const member = state.staff.find(({ id }) => id === staffId)
  if (!member || !canServe(member)) return fail('Send one of the traders of your firm.')
  const { id, name, money, sector, typeId } = offer
  const accountId = getClientAccountId(id)
  const account = createAccount(accountId, `Client ${name}`, money)
  const job: ClientJob = {
    id,
    accountId,
    typeId,
    name,
    money,
    sector,
    staffId,
    startTick: state.tick,
    endsTick: state.tick + type.days * TICKS_PER_DAY,
    marketPrice: getBenchmarkPrice(state),
    before: { assignment: member.assignment, mandate: member.mandate },
  }
  const next: GameState = {
    ...setAccount(state, account),
    clients: {
      ...clients,
      offers: clients.offers.filter((o) => o !== offer),
      jobs: [...clients.jobs, job],
    },
  }
  return updateStaff(next, staffId, (m) => ({
    ...m,
    accountId,
    assignment: getClientAssignment(offer),
    // The rest of the money stays safe, unless the trader thinks that nothing is too much.
    mandate: { breakAt: m.mandate.breakAt, budgetShare: 1, ...(hasAbility(m, 'overreaches') && { stretch: true }) },
  }))
}

/**
 * Sells everything and gives the client their money back, less what they pay. The stage
 * calls it when a job is over. A player who calls the trader back early gets nothing.
 */
export function endClientJob(state: GameState, jobId: number): ActionResult {
  const job = state.clients.jobs.find(({ id }) => id === jobId)
  if (!job) return fail('This job is over already.')
  return ok(finishJob(state, job, isOver(state, job) ? 1 : 0))
}

/** `payShare` 0 = the client pays nothing, whatever the result. */
function finishJob(state: GameState, job: ClientJob, payShare: 0 | 1): GameState {
  const positions = state.desk.positions.filter(({ accountId }) => accountId !== job.accountId)
  const sold = sellUnmanaged({ ...state, desk: { ...state.desk, positions } }, job.accountId)
  const standing = getStanding(sold, job)
  const cash = Math.max(0, getAccount(sold, job.accountId)?.cash ?? 0)
  const pay = Math.min(cash, payShare * getPay(job, standing))
  const accounts = { ...sold.accounts }
  delete accounts[job.accountId]
  accounts.firm = { ...accounts.firm, cash: accounts.firm.cash + pay }
  const member = state.staff.find(({ id }) => id === job.staffId)
  // Their stock may have left the market meanwhile.
  const assignment: StaffAssignment = isValidAssignment(job.before.assignment, getMarket(sold))
    ? job.before.assignment
    : { scope: 'macro' }
  const isHappy = pay > 0
  const isThanked = !isHappy && payShare > 0 && isThankful(job, standing)
  const isFriend = isHappy || isThanked
  const { clients } = sold
  const wait = isFriend ? 0 : CLIENT_DISAPPOINTED_DAYS * TICKS_PER_DAY
  const result: ClientResult = {
    tick: state.tick,
    name: job.name,
    staffName: member?.name ?? '',
    money: job.money,
    gain: standing.gain,
    pay,
    ...(isThanked && { isThanked }),
  }
  const next: GameState = {
    ...sold,
    accounts,
    staff: sold.staff.map((m) =>
      m.id === job.staffId ? { ...m, accountId: FIRM_ID, ...job.before, assignment } : m,
    ),
    clients: {
      ...clients,
      jobs: clients.jobs.filter(({ id }) => id !== job.id),
      nextArrivalTick: Math.max(clients.nextArrivalTick, state.tick) + wait,
      served: clients.served + (isFriend ? 1 : 0),
      disappointed: clients.disappointed + (isFriend ? 0 : 1),
      earned: clients.earned + pay,
      bestGain: isHappy ? Math.max(clients.bestGain, standing.gain) : clients.bestGain,
      results: [result, ...clients.results].slice(0, CLIENT_RESULTS_KEPT),
    },
  }
  const label = `${result.staffName} for ${job.name}`
  return record(next, { kind: isHappy ? 'clientPaid' : isThanked ? 'clientThanked' : 'clientLeft', subjectId: String(job.id), label })
}

export function setGameSpeed(state: GameState, speed: GameSpeed): ActionResult {
  if (!DEV_GAME_SPEEDS.includes(speed)) return fail('Unknown speed.')
  return ok({ ...state, speed })
}

export function resetGame(_state: GameState): ActionResult {
  return ok(createInitialState())
}

/** Goes on with the game from a save file, such as one from the browser or the desktop app. */
export function importSave(_state: GameState, text: string): ActionResult {
  const state = parseSave(text)
  return state ? ok(withOfferedSpeed(state)) : fail('This is not a save of Alpha Desk, or it is from a newer version.')
}

/** The game goes on without the player, who earns less but loses nothing. */
export function startAfk(state: GameState, startedBy: AfkRun['startedBy'] = 'player'): ActionResult {
  return state.afk.run ? fail('AFK mode is on already.') : ok(beginAfk(state, startedBy))
}

export function endAfk(state: GameState): ActionResult {
  return state.afk.run ? ok(finishAfk(state, state.afk.run)) : fail('AFK mode is not on.')
}

/** The player has read the briefing. The next one starts from here. */
export function closeBriefing(state: GameState): ActionResult {
  return ok({ ...state, briefing: createBriefing(state) })
}

// Raw materials ---------------------------------------------------------------

/** Buys a raw material at a fixed price for a while, from a company that offers it. */
export function signContract(state: GameState, goodId: GoodId, supplierId: CompanyId): ActionResult {
  if (!isFeatureOn('materials')) return fail(OFF)
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  const offer = getContractOffers(state, main.company, goodId).find(
    (entry) => entry.supplierId === supplierId,
  )
  if (!offer) return fail('This company makes no offer right now.')
  const contracts = [...(main.company.contracts ?? []), createContract(offer, state.tick)]
  return changeMain(state, (company) => ({ ...company, contracts }))
}

/** Lets contracts be signed at up to `limit` percent of the normal price. Null leaves it to the player. */
export function setContractLimit(state: GameState, limit: number | null): ActionResult {
  if (!isFeatureOn('materials')) return fail(OFF)
  if (limit !== null && !isValidContractLimit(limit)) {
    return fail(`Pick between ${CONTRACT_LIMITS.min}% and ${CONTRACT_LIMITS.max}%.`)
  }
  return changeMain(state, (company) => ({ ...company, contractLimit: limit }))
}

export function applyForMine(state: GameState, typeId: string): ActionResult {
  if (!(isFeatureOn('materials') && isOn('mine', typeId))) return fail(OFF)
  const main = getMainCompany(state)
  const type = MINES_BY_ID.get(typeId)
  if (!main) return fail(NO_COMPANY)
  if (!type) return fail('Unknown kind of mine.')
  const claims = main.company.claims ?? []
  if (claims.some((claim) => claim.typeId === typeId)) return fail('You already have a permit for one.')
  const paid = pay(state, main.id, type.permitFee, 'Your company does not have enough cash.')
  if (!paid.ok) return paid
  // At the start of a day, when permits arrive.
  const permitTick = (Math.ceil(state.tick / TICKS_PER_DAY) + type.permitDays) * TICKS_PER_DAY
  const id = Math.max(0, ...claims.map((claim) => claim.id)) + 1
  return changeMain(paid.state, (company) => ({
    ...company,
    claims: [...claims, { id, typeId, permitTick }],
  }))
}

/** Buys from a new subsidiary what nobody else is chosen for yet. */
const buyFromNew = (main: CompanyState, id: CompanyId, company: CompanyState): CompanyState =>
  getSupplies(main, company).reduce(
    (owner, { goodId }) =>
      owner.lines.some(({ suppliers }) => Object.hasOwn(suppliers, goodId)) ||
      owner.contracts?.some((contract) => contract.goodId === goodId)
        ? owner
        : withSupplier(owner, goodId, id),
    main,
  )

/** Builds what a permit allows. It is a subsidiary from the first day, with a CEO of its own. */
export function openMine(state: GameState, claimId: number): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  const { claims: before = [] } = main.company
  const claim = before.find(({ id }) => id === claimId)
  const type = claim && MINES_BY_ID.get(claim.typeId)
  if (!claim || !type) return fail('Unknown permit.')
  if (claim.permitTick > state.tick) return fail('The permit has not arrived yet.')
  const paid = pay(state, main.id, getMineCost(state, type), 'Your company does not have enough cash.')
  if (!paid.ok) return paid
  const id = `mine-${state.tick}-${claimId}`
  const mine = createMine(state, type, id, getMineCost(state, type))
  const claims = before.filter((entry) => entry !== claim)
  const { claims: _before, ...rest } = main.company
  const linked = buyFromNew(rest, id, mine)
  const owner = claims.length > 0 ? { ...linked, claims } : linked
  const companies = { ...paid.state.companies, [id]: { ...mine, ownerId: main.id } }
  return changeMain({ ...paid.state, companies }, () => owner)
}

// Own logistics firm ------------------------------------------------------------

/** Turns all own trucks into a subsidiary that also ships for others. */
export function foundLogisticsFirm(state: GameState): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  const { trucks, problem } = getLogisticsFirmPlan(state)
  if (problem) return fail(problem)
  const paid = changeFactory(state, LOGISTICS_FIRM_FEE, (factory) => ({
    ...factory,
    fleet: { trucks: 0, limit: 0 },
  }))
  if (!paid.ok) return paid
  const id = `logistics-${state.tick}`
  const firm = createLogisticsFirm(state, id, trucks)
  const companies = { ...paid.state.companies, [id]: { ...firm, ownerId: main.id } }
  return changeMain({ ...paid.state, companies }, (company) => buyFromNew(company, id, firm))
}
