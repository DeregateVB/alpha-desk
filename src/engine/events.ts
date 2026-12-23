import { STOCKS } from '../data/assets'
import {
  DAYS_PER_YEAR,
  EVENT_MAX_STRENGTH,
  EVENT_MIN_STRENGTH,
  TICKS_PER_DAY,
  TICKS_PER_YEAR,
} from '../data/config'
import { EVENTS } from '../data/events'
import { SECTORS } from '../data/sectors'
import type {
  ActiveEvent,
  EventsState,
  EventTarget,
  GameEventDefinition,
  GameModifiers,
  GameState,
  StockDefinition,
} from '../types/game'
import { createCompany } from './company'
import type { ForceSource } from './forces'
import { record } from './journal'
import { nextUniform } from './rng'

/** Things that happen in the world, and what they do to stocks and companies. */

const EVENTS_BY_ID: ReadonlyMap<string, GameEventDefinition> = new Map(
  EVENTS.map((event) => [event.id, event]),
)

export const getEventDefinition = (id: string): GameEventDefinition | undefined =>
  EVENTS_BY_ID.get(id)

export const createEventsState = (): EventsState => ({ active: [], nextId: 1 })

const getTargetId = (target: EventTarget): string | null => {
  if (target.reach === 'market') return null
  return target.reach === 'sector' ? target.sector : target.assetId
}

const isSameTarget = (a: EventTarget, b: EventTarget): boolean =>
  a.reach === b.reach && getTargetId(a) === getTargetId(b)

export function isHit(target: EventTarget, def: StockDefinition): boolean {
  if (target.reach === 'market') return true
  return target.reach === 'sector' ? def.sector === target.sector : def.id === target.assetId
}

/** Takes unknown input, because saves are checked with it too. */
export function isValidTarget(value: unknown): value is EventTarget {
  if (typeof value !== 'object' || value === null) return false
  const { reach, sector, assetId } = value as Record<string, unknown>
  if (reach === 'market') return true
  if (reach === 'sector') return SECTORS.some((s) => s.id === sector)
  return reach === 'company' && STOCKS.some((def) => def.id === assetId)
}

/**
 * Starts an event now. Everything that causes one uses this, so another system,
 * such as a factory, can also make news. The same event cannot run twice on the
 * same target.
 */
export function startEvent(
  state: GameState,
  eventId: string,
  target: EventTarget,
  strength = 1,
): GameState {
  const definition = getEventDefinition(eventId)
  const { active, nextId } = state.events
  if (!definition || definition.reach !== target.reach || !isValidTarget(target)) return state
  if (active.some((e) => e.eventId === eventId && isSameTarget(e.target, target))) return state

  const event: ActiveEvent = {
    id: nextId,
    eventId,
    target,
    strength,
    startedTick: state.tick,
    endTick: state.tick + definition.durationDays * TICKS_PER_DAY,
  }
  const next = {
    ...changeCompanies(state, definition, event),
    events: { active: [...active, event], nextId: nextId + 1 },
  }
  return record(next, {
    kind: 'eventStarted',
    subjectId: eventId,
    label: definition.name,
    targetId: getTargetId(target),
  })
}

/** The lasting part of an event happens at once. The price follows over time. */
function changeCompanies(
  state: GameState,
  definition: GameEventDefinition,
  event: ActiveEvent,
): GameState {
  const companies = { ...state.companies }
  for (const { on = event.target, revenueMult = 1, marginMult = 1 } of definition.effects) {
    if (revenueMult === 1 && marginMult === 1) continue
    for (const def of STOCKS) {
      if (!isHit(on, def)) continue
      const company = companies[def.id] ?? createCompany(def)
      companies[def.id] = {
        revenueAnnual: company.revenueAnnual * revenueMult ** event.strength,
        netMargin: company.netMargin * marginMult ** event.strength,
      }
    }
  }
  return { ...state, companies }
}

/** Ends what is over, then draws new events once per market day. */
export function processEvents(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  let next = endEvents(state)
  if (state.tick % TICKS_PER_DAY !== 0) return next

  for (const definition of EVENTS) {
    if (definition.timesPerYear <= 0) continue
    const chance = nextUniform(next.rngState)
    next = { ...next, rngState: chance.rngState }
    if (chance.value >= definition.timesPerYear / DAYS_PER_YEAR) continue

    const target = nextUniform(next.rngState)
    const strength = nextUniform(target.rngState)
    next = startEvent(
      { ...next, rngState: strength.rngState },
      definition.id,
      pickTarget(definition.reach, target.value),
      EVENT_MIN_STRENGTH + strength.value * (EVENT_MAX_STRENGTH - EVENT_MIN_STRENGTH),
    )
  }
  return next
}

function endEvents(state: GameState): GameState {
  const { active } = state.events
  const over = active.filter((event) => event.endTick <= state.tick)
  if (over.length === 0) return state

  let next: GameState = {
    ...state,
    events: { ...state.events, active: active.filter((event) => event.endTick > state.tick) },
  }
  for (const { eventId, target } of over) {
    next = record(next, {
      kind: 'eventEnded',
      subjectId: eventId,
      label: getEventDefinition(eventId)?.name ?? eventId,
      targetId: getTargetId(target),
    })
  }
  return next
}

/** `roll` is uniform in [0, 1). */
function pickTarget(reach: EventTarget['reach'], roll: number): EventTarget {
  if (reach === 'sector') {
    const sector = SECTORS[Math.floor(roll * SECTORS.length)]
    if (sector) return { reach, sector: sector.id }
  }
  if (reach === 'company') {
    const def = STOCKS[Math.floor(roll * STOCKS.length)]
    if (def) return { reach, assetId: def.id }
  }
  return { reach: 'market' }
}

/** The push is strongest at the start and fades to nothing at the end. */
export const eventForces: ForceSource = (state) => {
  const running = state.events.active.flatMap((event) => {
    const length = event.endTick - event.startedTick
    const left = (event.endTick - state.tick) / length
    return (getEventDefinition(event.eventId)?.effects ?? []).map((effect) => ({
      on: effect.on ?? event.target,
      driftAnnual:
        (2 * left * (effect.priceMove ?? 0) * event.strength) / (length / TICKS_PER_YEAR),
      volatilityMult: 1 + ((effect.volatilityMult ?? 1) ** event.strength - 1) * left,
    }))
  })
  return (def) => running.filter(({ on }) => isHit(on, def))
}
