import { RULE_TEMPLATES_BY_ID } from '../data/automation'
import { GAME_SPEEDS, MAX_AUTOMATION_RULES } from '../data/config'
import { EQUIPMENT_BY_ID } from '../data/equipment'
import type {
  AccountId,
  AssetId,
  AutomationRule,
  GameSpeed,
  GameState,
  Holding,
  OfficeState,
  RuleSettings,
  SkillPlan,
  StaffAssignment,
  StaffMember,
  StaffRole,
} from '../types/game'
import { FIRM_ID, getAccount, hasDrip, setAccount } from './accounts'
import { getSettingsError, renumber } from './automationRule'
import { record } from './journal'
import { getMarket } from './listings'
import { getModifiers } from './modifiers'
import {
  countFirmStaff,
  getNextOfficeTier,
  getOwnedLevel,
  getResaleValue,
  getSlotUsage,
  getStaffSlots,
  isInstalled,
} from './office'
import { getFreeHolding, releasePositions, SHARE_ROUNDING } from './positions'
import { getJobSeekers, removeRecruit } from './recruits'
import { cleanPlan, findBranch, followPlan, forgetBranch, getNextStep, getPointsIn, getResetCost, learnNext } from './skillTree'
import { createStaffMember, isValidAssignment } from './staffMember'
import { createInitialState } from './state'
import { maxAffordableShares, quoteBuy, quoteSell } from './trading'

/**
 * Every player-driven change to the game goes through here. Actions are pure:
 * they validate, then return a new state or an error, and never throw.
 */
export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string }
export type TradeQuantity = number | 'max'

const ok = (state: GameState): ActionResult => ({ ok: true, state })
const fail = (error: string): ActionResult => ({ ok: false, error })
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
  const shares = quantity === 'max' ? maxAffordableShares(asset.price, account.cash, mods) : quantity
  if (quantity === 'max' && shares === 0) return fail(`Not enough cash for 1 ${def.ticker}.`)
  if (!isValidQuantity(shares)) return fail('Enter a quantity above zero.')

  const quote = quoteBuy(asset.price, shares, mods)
  if (quote.total > account.cash) return fail(`Not enough cash for ${shares} ${def.ticker}.`)

  const held: Holding = account.holdings[assetId] ?? { shares: 0, costBasis: 0 }
  return ok(
    setAccount(state, {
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
  const asset = state.assets[assetId]
  const held = account?.holdings[assetId]
  if (!account || !asset || !held || !isValidQuantity(shares)) return fail('Nothing to sell.')
  if (shares > held.shares + SHARE_ROUNDING) return fail('There are not that many shares.')

  const quote = quoteSell(asset.price, shares, getModifiers(state))
  const holdings = { ...account.holdings }
  if (held.shares - shares < SHARE_ROUNDING) delete holdings[assetId]
  else {
    holdings[assetId] = {
      shares: held.shares - shares,
      costBasis: Math.max(0, held.costBasis - costSold),
    }
  }

  return ok(
    setAccount(state, {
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

export function toggleDrip(
  state: GameState,
  assetId: AssetId,
  accountId: AccountId = FIRM_ID,
): ActionResult {
  const def = getMarket(state).byId.get(assetId)
  if (!def) return fail('Unknown asset.')
  const account = getAccount(state, accountId)
  if (!account) return fail('Unknown account.')
  const drip = { ...account.drip, [assetId]: !hasDrip(account, def) }
  return ok(setAccount(state, { ...account, drip }))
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
  if (countFirmStaff(state) >= getStaffSlots(state)) {
    return fail('Every seat is taken. A bigger office has room for more people.')
  }
  const paid = payFromFirm(state, candidate.hireCost, `Not enough cash to hire ${candidate.name}.`)
  if (!paid.ok) return paid
  const person = {
    ...createStaffMember(candidate),
    skillPlan: state.skillPlans[candidate.role] ?? [],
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
  const next = releasePositions(
    { ...state, staff: state.staff.filter((m) => m !== member) },
    staffId,
  )
  return ok(record(next, { kind: 'left', subjectId: member.id, label: member.name }))
}

export function assignStaff(
  state: GameState,
  staffId: string,
  assignment: StaffAssignment,
): ActionResult {
  if (!isValidAssignment(assignment, getMarket(state))) return fail('Unknown assignment.')
  return updateStaff(state, staffId, (member) => ({ ...member, assignment }))
}

/** How much of the account's money a trader may invest. 0 = no new purchases. */
export function setTraderBudget(state: GameState, staffId: string, share: number): ActionResult {
  if (!Number.isFinite(share) || share < 0 || share > 1) return fail('Pick between 0% and 100%.')
  return updateStaff(state, staffId, (member) => ({
    ...member,
    mandate: { ...member.mandate, budgetShare: share },
  }))
}

export function toggleStaffRest(state: GameState, staffId: string): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (member?.burnedOut) return fail(`${member.name} is burned out and has to recover first.`)
  return updateStaff(state, staffId, (m) => ({ ...m, resting: !m.resting }))
}

/** Learns the next step of a branch. */
export function learnSkill(state: GameState, staffId: string, branchId: string): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  const branch = findBranch(member.role, branchId)
  if (!branch) return fail('Unknown branch.')
  if (!getNextStep(member, branch)) return fail(`${member.name} has learned all of ${branch.name}.`)
  const learned = learnNext(member, branch)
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
  const branch = findBranch(member.role, branchId)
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
    followPlan({ ...member, skillPlan: cleanPlan(plan, member.role) }),
  )
}

/** Gives everyone of a role the same plan, and all who are hired later. */
export function setRoleSkillPlan(state: GameState, role: StaffRole, plan: SkillPlan): ActionResult {
  const skillPlan = cleanPlan(plan, role)
  return ok({
    ...state,
    skillPlans: { ...state.skillPlans, [role]: skillPlan },
    staff: state.staff.map((member) =>
      member.role === role ? followPlan({ ...member, skillPlan }) : member,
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
 * Buys an item, or the next level of an item the player owns. A new item is
 * installed at once if it fits, and otherwise goes to storage.
 */
export function buyEquipment(state: GameState, itemId: string): ActionResult {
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

export function setGameSpeed(state: GameState, speed: GameSpeed): ActionResult {
  if (!GAME_SPEEDS.includes(speed)) return fail('Unknown speed.')
  return ok({ ...state, speed })
}

export function resetGame(_state: GameState): ActionResult {
  return ok(createInitialState())
}
