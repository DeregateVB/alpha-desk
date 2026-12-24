import { CHOICE_PAUSE_DAYS, CHOICE_RESULT_DAYS, DAYS_PER_YEAR, TICKS_PER_DAY } from '../data/config'
import { EVENT_CHOICES, findOption, getEventChoice, type EventChoice, type EventOption } from '../data/eventChoices'
import type { WorldId } from '../data/tabs'
import type {
  AccountId,
  ActiveEvent,
  ChoiceEffects,
  EventChoicesState,
  EventSituation,
  GameState,
  OpenEventChoice,
} from '../types/game'
import { FIRM_ID } from './accounts'
import { changeBrand } from './brand'
import { getResults } from './company'
import { withoutAnswer } from './eventChoices'
import { getEventDefinition } from './events'
import { countLines, getMainCompany } from './factory'
import { getSector } from './goods'
import { multiplyDemand } from './products'
import { inviteBest } from './recruits'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'
import { getAccountWorth } from './worth'

/** Decisions for the player during large events: who gets asked, what an answer does at once, and the end. */

export const createEventChoices = (): EventChoicesState => ({ open: {}, nextTick: {} })

// Who gets asked ----------------------------------------------------------------------------

/** What an event means for the market or the player's company, or null if nothing to decide. */
type SituationReader = (state: GameState, event: ActiveEvent) => EventSituation | null

const readMarket: SituationReader = (state, { eventId, target }) => {
  const move = getEventDefinition(eventId)?.effects[0]?.priceMove ?? 0
  const hasTrader = state.staff.some((member) => member.accountId === FIRM_ID && canDo(member, 'trade'))
  if (target.reach !== 'market' || move === 0 || !hasTrader) return null
  return move > 0 ? 'marketUp' : 'marketDown'
}

const readDemand: SituationReader = (state, { eventId, target }) => {
  const main = getMainCompany(state)
  if (!main || countLines(main.factory) === 0 || target.reach !== 'sector') return null
  const effects = getEventDefinition(eventId)?.effects ?? []
  // Buyers of the very goods the company makes say more than the industry.
  const buyers = effects.flatMap(({ goodBuyers = {} }) =>
    main.company.lines.map(({ goodId, share }) => share * Math.log(goodBuyers[goodId] ?? 1)),
  )
  const revenue = target.sector === getSector(main.company) ? Math.log(effects[0]?.revenueMult ?? 1) : 0
  const change = buyers.reduce((sum, push) => sum + push, 0) || revenue
  if (change === 0) return null
  return change > 0 ? 'demandUp' : 'demandDown'
}

const SITUATION_READERS: Readonly<Record<WorldId, SituationReader>> = {
  firm: readMarket,
  company: readDemand,
}

const WORLD_IDS = Object.keys(SITUATION_READERS) as WorldId[]

/** Only while at least half of the event is left, or the answer would hardly matter. */
function findChoice(state: GameState, world: WorldId): OpenEventChoice | null {
  for (const event of state.events.active) {
    if (event.endTick - state.tick < (event.endTick - event.startedTick) / 2) continue
    const situation = SITUATION_READERS[world](state, event)
    const choice = EVENT_CHOICES.find((entry) => entry.world === world && entry.situation === situation)
    if (!choice) continue
    const { eventId, endTick } = event
    return { eventId, choiceId: choice.id, optionId: null, note: null, endTick, brought: 0 }
  }
  return null
}

// Every day -----------------------------------------------------------------------------------

const setOpen = (state: GameState, world: WorldId, open: OpenEventChoice | null): GameState => {
  const { [world]: _before, ...others } = state.eventChoices.open
  return { ...state, eventChoices: { ...state.eventChoices, open: open ? { ...others, [world]: open } : others } }
}

/** What the decision changes in the profit of one day. */
function getDailyDifference(state: GameState): number {
  const main = getMainCompany(state)
  if (!main?.company.eventAnswer) return 0
  const usual = getResults(state, withoutAnswer(main.company)).profitAnnual
  return (getResults(state, main.company).profitAnnual - usual) / DAYS_PER_YEAR
}

function clearAnswer(state: GameState): GameState {
  const main = getMainCompany(state)
  if (!main?.company.eventAnswer) return state
  return { ...state, companies: { ...state.companies, [main.id]: withoutAnswer(main.company) } }
}

const isKnown = ({ choiceId, optionId }: OpenEventChoice): boolean =>
  optionId === null ? getEventChoice(choiceId) !== undefined : findOption(choiceId, optionId) !== undefined

/** Once per market day: decisions end with their event, and a new one may open. */
export function runEventChoices(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  let next = state
  for (const world of WORLD_IDS) {
    const open = next.eventChoices.open[world]
    const isOver = !open || !isKnown(open) || state.tick >= open.endTick
    if (world === 'company') {
      if (isOver) next = clearAnswer(next)
      else if (open.optionId) next = setOpen(next, world, { ...open, brought: open.brought + getDailyDifference(next) })
    }
    if (open && isOver) {
      // A result in money stays in view for a while.
      const isShown = isKnown(open) && open.brought !== 0 && state.tick < open.endTick + CHOICE_RESULT_DAYS * TICKS_PER_DAY
      if (!isShown) next = setOpen(next, world, null)
    }
    if (next.eventChoices.open[world] || state.tick < (state.eventChoices.nextTick[world] ?? 0)) continue
    const found = findChoice(next, world)
    if (!found) continue
    next = setOpen(next, world, found)
    const nextTick = { ...next.eventChoices.nextTick, [world]: state.tick + CHOICE_PAUSE_DAYS * TICKS_PER_DAY }
    next = { ...next, eventChoices: { ...next.eventChoices, nextTick } }
  }
  return next
}

// The answer ----------------------------------------------------------------------------------

/** What an option costs now, and who pays. */
export function getChoiceCost(
  state: GameState,
  { worthShare = 0, profitShare = 0 }: ChoiceEffects,
): number {
  const company = getMainCompany(state)?.company
  const profit = company ? Math.max(0, company.revenueAnnual * company.netMargin) : 0
  return worthShare * Math.max(0, getAccountWorth(state, state.accounts[FIRM_ID])) + profitShare * profit
}

export const getPayer = (state: GameState, world: WorldId): AccountId | undefined =>
  world === 'firm' ? FIRM_ID : getMainCompany(state)?.id

/** The question that waits for an answer now. */
export function getOpenQuestion(state: GameState, world: WorldId): { open: OpenEventChoice; choice: EventChoice } | null {
  const open = state.eventChoices.open[world]
  const choice = open && getEventChoice(open.choiceId)
  if (!choice || open.optionId || state.tick >= open.endTick || state.afk.run || !isFeatureOn('eventChoices')) return null
  return { open, choice }
}

/** Everything an answer does except paying for it. Without an option, all goes on as usual. */
export function carryOut(state: GameState, world: WorldId, option: EventOption | null): GameState {
  const open = state.eventChoices.open[world]
  if (!open) return state
  if (!option) return setOpen(state, world, null)
  const { recruitPicks } = option.effects
  const invited = recruitPicks ? inviteBest(state, recruitPicks) : null
  const note = invited && `${invited.person.name} is looking for a job, see Staff`
  const next = setOpen(invited?.state ?? state, world, { ...open, optionId: option.id, note })
  const main = getMainCompany(next)
  if (world !== 'company' || !main) return next
  const { brandMult = 1, demandMult = 1 } = option.effects
  const company = {
    ...changeBrand(multiplyDemand(main.company, () => demandMult), brandMult),
    eventAnswer: { choiceId: open.choiceId, optionId: option.id },
  }
  return { ...next, companies: { ...next.companies, [main.id]: company } }
}
