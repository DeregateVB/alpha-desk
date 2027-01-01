import { RULE_TEMPLATES_BY_ID } from '../data/automation'
import { RULE_PLAYS, STEWARD_PACE, STEWARD_TIERS, type RulePlayDefinition } from '../data/rulePlays'
import type { AutomationRule, GameState, RuleStewardState, RuleTry, StaffMember } from '../types/game'
import { FIRM_ID } from './accounts'
import { getSettingsError } from './automationRule'
import { getMarket } from './listings'
import { canDo } from './staffTasks'
import { getWorkSkill } from './staffMember'

/** Facts about rules that staff run, shared by the stage, the actions and the screen. */

export const createSteward = (seed: number): RuleStewardState => ({ rngState: (seed ^ 0x4c7a9e21) >>> 0, on: true, nextTick: 0, vetoed: [], cooling: {}, log: [] })

export const getStewardTier = (person: StaffMember): 1 | 2 | 3 =>
  STEWARD_TIERS.find(({ skill, level }) => getWorkSkill(person) >= skill && person.level >= level)?.tier ?? 1

/** The part of the orders of their rules that somebody looks at before those go out. */
export const getSight = (person: StaffMember): number => STEWARD_PACE[getStewardTier(person)].sight

/** What the orders of a rule did, with all the numbers that were tried. */
export const getRuleRecord = ({ automation }: Pick<GameState, 'automation'>, ruleId: string): Pick<RuleTry, 'orders' | 'good' | 'effect' | 'squares'> =>
  automation.results.tries.reduce(
    (sum, t) => (t.ruleId === ruleId ? { orders: sum.orders + t.orders, good: sum.good + t.good, effect: sum.effect + t.effect, squares: sum.squares + t.squares } : sum),
    { orders: 0, good: 0, effect: 0, squares: 0 },
  )

/** Closed trades that a trader needs before anybody calls them struggling. */
const ENOUGH_TRADES = 8

/** The trader of the firm who loses more often than they win, and the most often. */
export function getStruggler({ staff }: Pick<GameState, 'staff'>): StaffMember | undefined {
  const share = ({ record }: StaffMember) => record.goodTrades / record.closedTrades
  return staff
    .filter((member) => canDo(member, 'trade') && member.accountId === FIRM_ID && member.record.closedTrades >= ENOUGH_TRADES && share(member) < 0.5)
    .sort((a, b) => share(a) - share(b))[0]
}

export const isSameRule = (a: AutomationRule, b: AutomationRule): boolean =>
  a.accountId === b.accountId &&
  a.triggerType === b.triggerType &&
  a.actionType === b.actionType &&
  a.regimeId === b.regimeId &&
  JSON.stringify(a.target) === JSON.stringify(b.target)

/** The rules that a play would add. Null if it cannot be done now. Ids are free ones. */
export function toStaffRule(state: GameState, play: RulePlayDefinition, person: StaffMember, number?: number): AutomationRule[] | null {
  const { rules, log } = state.automation
  const used = [...rules.map((r) => r.id), ...log.map((entry) => entry.ruleId)].map((id) => Number(id.replace('rule-', ''))).filter(Number.isInteger)
  const first = Math.max(0, ...used) + 1
  const struggler = play.isForStruggler ? getStruggler(state) : undefined
  if (play.isForStruggler && !struggler) return null
  const added = play.templates.flatMap((templateId, i): AutomationRule[] => {
    const template = RULE_TEMPLATES_BY_ID.get(templateId)
    if (!template) return []
    const size = template.settings.actionType === 'buy' ? Math.min(STEWARD_PACE[getStewardTier(person)].cash, template.settings.size) : template.settings.size
    const target = struggler ? { scope: 'trader' as const, traderId: struggler.id } : template.settings.target
    const threshold = (i === 0 ? number : undefined) ?? template.settings.threshold
    const settings = { ...template.settings, threshold, size, target }
    if (getSettingsError(settings, getMarket(state))) return []
    return [{ ...settings, id: `rule-${first + i}`, accountId: FIRM_ID, enabled: true, staffId: person.id, play: play.id, sinceTick: state.tick, priority: rules.length + i + 1, lastTriggeredTick: null, lastRegimeTick: null, runs: 0 }]
  })
  return added.length === play.templates.length ? added : null
}

/** The play that a rule of the player is the same as, if staff know it. */
export const findPlay = (rule: AutomationRule): string | undefined =>
  RULE_PLAYS.flatMap(({ id, templates, isForStruggler }) => {
    const settings = RULE_TEMPLATES_BY_ID.get(templates[0])?.settings
    const fits = settings && settings.triggerType === rule.triggerType && settings.actionType === rule.actionType && Boolean(isForStruggler) === (rule.target.scope === 'trader')
    // Taking a part of a gain is another play than taking all of it.
    return fits ? [{ id, off: settings.sizingMode === rule.sizingMode ? Math.abs(settings.size - rule.size) : Infinity }] : []
  }).sort((a, b) => a.off - b.off)[0]?.id
