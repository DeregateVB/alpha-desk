import {
  DAYS_PER_YEAR,
  EVENT_COMPANY_RANGE,
  EVENT_REACH_MOVE,
  EVENT_LEAD_DAYS,
  EVENT_MAX_STRENGTH,
  EVENT_MIN_STRENGTH,
  EVENT_PEAK,
  TICKS_PER_DAY,
  TICKS_PER_YEAR,
  USUAL_WORLD,
} from '../data/config'
import { EVENTS } from '../data/events'
import { SECTORS } from '../data/sectors'
import type {
  ActiveEvent,
  EventsState,
  EventEffect,
  EventTarget,
  GameEventDefinition,
  GameModifiers,
  GameState,
  GoodsState,
  StockDefinition,
  UpcomingEvent,
} from '../types/game'
import { changeBrand } from './brand'
import { createCompany } from './company'
import type { ForceSource } from './forces'
import { record } from './journal'
import { buyBack, getMarket } from './listings'
import { nextUniform } from './rng'
import { isFeatureOn, isOn } from './switches'

/** Things that happen in the world, and what they do to stocks and companies. */

const EVENTS_BY_ID: ReadonlyMap<string, GameEventDefinition> = new Map(
  EVENTS.map((event) => [event.id, event]),
)

export const getEventDefinition = (id: string): GameEventDefinition | undefined =>
  EVENTS_BY_ID.get(id)

export const createEventsState = (): EventsState => ({ upcoming: [], active: [], nextId: 1 })

export const getTargetId = (target: EventTarget): string | null => {
  if (target.reach === 'market') return null
  return target.reach === 'sector' ? target.sector : target.assetId
}

export const isSameTarget = (a: EventTarget, b: EventTarget): boolean =>
  a.reach === b.reach && getTargetId(a) === getTargetId(b)

export function isHit(target: EventTarget, def: StockDefinition): boolean {
  if (target.reach === 'market') return true
  return target.reach === 'sector' ? def.sector === target.sector : def.id === target.assetId
}

/** Takes unknown input, because saves are checked with it too. */
export function isValidTarget(
  value: unknown,
  stocks: readonly StockDefinition[],
): value is EventTarget {
  if (typeof value !== 'object' || value === null) return false
  const { reach, sector, assetId } = value as Record<string, unknown>
  if (reach === 'market') return true
  if (reach === 'sector') return SECTORS.some((s) => s.id === sector)
  return reach === 'company' && stocks.some((def) => def.id === assetId)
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
  const { nextId } = state.events
  const next = { ...state, events: { ...state.events, nextId: nextId + 1 } }
  const started = launch(next, { id: nextId, eventId, target, strength, startTick: state.tick })
  return started === next ? state : started
}

/** Lets an event happen later. Until then only analysts can hear of it. */
function scheduleEvent(state: GameState, event: Omit<UpcomingEvent, 'id'>): GameState {
  const { upcoming, nextId } = state.events
  return {
    ...state,
    events: { ...state.events, upcoming: [...upcoming, { id: nextId, ...event }], nextId: nextId + 1 },
  }
}

function launch(state: GameState, { id, eventId, target, strength }: UpcomingEvent): GameState {
  const definition = getEventDefinition(eventId)
  const { active } = state.events
  if (!definition || definition.reach !== target.reach || !isValidTarget(target, getMarket(state).stocks)) {
    return state
  }
  if (active.some((e) => e.eventId === eventId && isSameTarget(e.target, target))) return state

  const event: ActiveEvent = {
    id,
    eventId,
    target,
    strength,
    startedTick: state.tick,
    endTick: state.tick + definition.durationDays * TICKS_PER_DAY,
  }
  const next = {
    ...changeCompanies(state, definition, event),
    events: { ...state.events, active: [...active, event] },
  }
  const recorded = record(next, {
    kind: 'eventStarted',
    subjectId: eventId,
    label: definition.name,
    targetId: getTargetId(target),
  })
  return planFollowUp(recorded, event)
}

/** The lasting part of an event happens at once. The price follows over time. */
function changeCompanies(
  state: GameState,
  definition: GameEventDefinition,
  event: ActiveEvent,
): GameState {
  const companies = { ...state.companies }
  for (const { on = event.target, revenueMult = 1, marginMult = 1, brandMult = 1 } of definition.effects) {
    if (revenueMult === 1 && marginMult === 1 && brandMult === 1) continue
    for (const def of getMarket(state).stocks) {
      if (!isHit(on, def)) continue
      const company = companies[def.id] ?? createCompany(def.name, def.company)
      companies[def.id] = {
        ...changeBrand(company, brandMult ** event.strength),
        // What it can sell. Its revenue follows as customers come and go.
        demandAnnual: changeFigure(
          company.demandAnnual,
          def.company.revenueAnnual,
          revenueMult ** event.strength,
        ),
        netMargin: changeFigure(
          company.netMargin,
          def.company.netMargin,
          marginMult ** event.strength,
        ),
      }
    }
  }
  const next = { ...state, companies, goods: changeBuyers(state.goods, definition, event.strength) }
  const bought = definition.effects.reduce((sum, { buyback = 0 }) => sum + buyback * event.strength, 0)
  return bought > 0 && event.target.reach === 'company' && isFeatureOn('catalysts') ? buyBack(next, event.target.assetId, bought) : next
}

/** Buyers come or go at once. Prices, orders and new makers follow by themselves. */
function changeBuyers(
  before: GoodsState,
  { effects }: GameEventDefinition,
  strength: number,
): GoodsState {
  const goods = { ...before }
  for (const [goodId, mult] of effects.flatMap(({ goodBuyers = {} }) => Object.entries(goodBuyers))) {
    const good = goods[goodId]
    if (!good?.buyers) continue
    goods[goodId] = { ...good, buyers: { ...good.buyers, annual: good.buyers.annual * mult ** strength } }
  }
  return goods
}

/**
 * The further a figure already is from its start, the less another push the same
 * way does. News can go on for centuries of play without ruining a company or
 * making it endless. A figure that something else moved past the range stays.
 */
function changeFigure(value: number, start: number, mult: number): number {
  const range = Math.log(EVENT_COMPANY_RANGE)
  const distance = Math.log(value / start)
  const push = Math.log(mult)
  if (!Number.isFinite(distance) || !Number.isFinite(push)) return value
  if (push * distance < 0) return value * mult
  const room = Math.max(0, range - Math.abs(distance))
  const share = room / range
  return value * Math.exp(Math.sign(push) * Math.min(room, Math.abs(push) * share))
}

/** More stocks and industries bring as much more news, so each of them hears as much as before. */
function getWorldScale(state: GameState, { reach, sectors }: GameEventDefinition): number {
  if (sectors || reach === 'market') return 1
  return reach === 'company' ? getMarket(state).stocks.length / USUAL_WORLD.stocks : SECTORS.length / USUAL_WORLD.sectors
}

/** Ends and starts what is due, then draws new events once per market day. */
export function processEvents(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  let next = startDue(endEvents(state))
  if (state.tick % TICKS_PER_DAY !== 0) return next

  for (const definition of EVENTS) {
    if (definition.timesPerYear <= 0) continue
    const chance = nextUniform(next.rngState)
    next = { ...next, rngState: chance.rngState }
    if (chance.value >= (definition.timesPerYear * getWorldScale(next, definition)) / DAYS_PER_YEAR) continue
    // After the draw, so that the luck of all others stays the same.
    if (!isOn('event', definition.id)) continue

    const roll = nextUniform(next.rngState)
    const strength = nextUniform(roll.rngState)
    const picked = pickTarget(definition, getMarket(next).stocks, roll.value)
    if (!picked) continue
    next = scheduleEvent(
      { ...next, rngState: strength.rngState },
      {
        eventId: definition.id,
        target: picked,
        strength: EVENT_MIN_STRENGTH + strength.value * (EVENT_MAX_STRENGTH - EVENT_MIN_STRENGTH),
        startTick: state.tick + EVENT_LEAD_DAYS * TICKS_PER_DAY,
      },
    )
  }
  return next
}

function startDue(state: GameState): GameState {
  const { upcoming } = state.events
  const due = upcoming.filter((event) => event.startTick <= state.tick)
  if (due.length === 0) return state
  const left = upcoming.filter((event) => event.startTick > state.tick)
  return due.reduce(launch, { ...state, events: { ...state.events, upcoming: left } })
}

function endEvents(state: GameState): GameState {
  const { active } = state.events
  const over = active.filter((event) => event.endTick <= state.tick)
  if (over.length === 0) return state

  let next: GameState = {
    ...state,
    events: { ...state.events, active: active.filter((event) => event.endTick > state.tick) },
  }
  for (const event of over) {
    next = record(next, {
      kind: 'eventEnded',
      subjectId: event.eventId,
      label: getEventDefinition(event.eventId)?.name ?? event.eventId,
      targetId: getTargetId(event.target),
    })
  }
  return next
}

/**
 * Draws at most one follow-up, which starts when the event ends. It is drawn at the
 * start, so that a good analyst can know how a story goes on. It is as strong as
 * the event it grows out of.
 */
function planFollowUp(state: GameState, { eventId, target, strength, endTick }: ActiveEvent): GameState {
  const followUps = getEventDefinition(eventId)?.followUps ?? []
  if (followUps.length === 0) return state
  const roll = nextUniform(state.rngState)
  const next = { ...state, rngState: roll.rngState }
  let limit = 0
  for (const followUp of followUps) {
    limit += followUp.chance
    if (roll.value >= limit) continue
    return scheduleEvent(next, { eventId: followUp.eventId, target, strength, startTick: endTick })
  }
  return next
}

/** Everything a random event can hit. Each has the same chance. */
export function getPossibleTargets(
  { reach, sectors }: GameEventDefinition,
  stocks: readonly StockDefinition[],
): EventTarget[] {
  const isAllowed = (sector: string) => !sectors || sectors.includes(sector)
  switch (reach) {
    case 'market':
      return [{ reach }]
    case 'sector':
      return SECTORS.filter((s) => isAllowed(s.id)).map((s) => ({ reach, sector: s.id }))
    case 'company':
      return stocks.filter((def) => isAllowed(def.sector)).map((def) => ({ reach, assetId: def.id }))
  }
}

/** `roll` is uniform in [0, 1). */
function pickTarget(
  definition: GameEventDefinition,
  stocks: readonly StockDefinition[],
  roll: number,
): EventTarget | undefined {
  const targets = getPossibleTargets(definition, stocks)
  return targets[Math.floor(roll * targets.length)]
}

/** Share of an event's length that is left at a tick, from 1 down to 0. */
const getTimeLeft = ({ startedTick, endTick }: ActiveEvent, tick: number): number =>
  Math.min(1, Math.max(0, (endTick - tick) / (endTick - startedTick)))

/** Share of an event's price move that is still to come at a tick. */
const getMoveLeft = (event: ActiveEvent, tick: number): number =>
  getTimeLeft(event, tick) ** EVENT_PEAK * (1 + EVENT_PEAK * (1 - getTimeLeft(event, tick)))

/** How strong an event is at a tick, from 0 when it begins to 1 at its peak and back to 0. */
const getPressure = (event: ActiveEvent, tick: number): number => {
  const left = getTimeLeft(event, tick)
  return Math.min(1, (1 - left) * EVENT_PEAK, left / (1 - 1 / EVENT_PEAK))
}

/** The log price move of an effect at strength 1. The more stocks it hits, the calmer it is. */
export const getPriceMove = ({ priceMove = 0 }: EventEffect, on: EventTarget): number =>
  priceMove * EVENT_REACH_MOVE[on.reach]

/** What an event does. Nothing while it is switched off. */
const getEffects = (id: string) =>
  isFeatureOn('events') && isOn('event', id) ? (getEventDefinition(id)?.effects ?? []) : []

/** Every effect of the running events, with what it hits. */
const getRunningEffects = (state: GameState) =>
  state.events.active.flatMap((event) =>
    getEffects(event.eventId).map((effect) => ({
      event,
      effect,
      on: effect.on ?? event.target,
    })),
  )

/** What running events do to the price of each good, as a log move. Fades like the price moves. */
export function getEventGoodPushes(state: GameState): Record<string, number> {
  const pushes: Record<string, number> = {}
  for (const { event, effect } of getRunningEffects(state)) {
    for (const [goodId, mult] of Object.entries(effect.goodPrices ?? {})) {
      const push = Math.log(mult) * event.strength * getPressure(event, state.tick)
      pushes[goodId] = (pushes[goodId] ?? 0) + push
    }
  }
  return pushes
}

/** The push builds up and then fades to nothing at the end. */
export const eventForces: ForceSource = (state) => {
  const running = getRunningEffects(state).map(({ event, effect, on }) => {
    const moveNow = getMoveLeft(event, state.tick) - getMoveLeft(event, state.tick + 1)
    const pressure = getPressure(event, state.tick)
    return {
      on,
      driftAnnual: getPriceMove(effect, on) * event.strength * moveNow * TICKS_PER_YEAR,
      volatilityMult: 1 + ((effect.volatilityMult ?? 1) ** event.strength - 1) * pressure,
    }
  })
  return (def) => running.filter(({ on }) => isHit(on, def))
}

/**
 * The expected log price move that running events still have to give a stock. This
 * is the truth: a person should only get an estimate of it, by their skill.
 */
export const getPendingEventMove = (state: GameState): ((def: StockDefinition) => number) =>
  readEventMoves(state, (event) => getMoveLeft(event, state.tick))

/** The same for news that has come out since `tick` only. */
export const getEventMoveSince = (state: GameState, tick: number): ((def: StockDefinition) => number) =>
  getPendingEventMove({ ...state, events: { ...state.events, active: state.events.active.filter(({ startedTick }) => startedTick > tick) } })

/** All that running events do to a price, also what is over. It is what a headline sounds like. */
export const getWholeEventMove = (state: GameState): ((def: StockDefinition) => number) => readEventMoves(state, () => 1)

function readEventMoves(state: GameState, getShare: (event: ActiveEvent) => number): (def: StockDefinition) => number {
  const pending = getRunningEffects(state).map(({ event, effect, on }) => ({
    on,
    move: getPriceMove(effect, on) * event.strength * getShare(event),
  }))
  return (def) => pending.reduce((sum, { on, move }) => (isHit(on, def) ? sum + move : sum), 0)
}

/** The log price move of events that have not started, at the given strengths. */
export function getWholeMove(
  stories: readonly Pick<UpcomingEvent, 'eventId' | 'target' | 'strength'>[],
): (def: StockDefinition) => number {
  const moves = stories.flatMap(({ eventId, target, strength }) =>
    getEffects(eventId).map((effect) => ({
      on: effect.on ?? target,
      move: getPriceMove(effect, effect.on ?? target) * strength,
    })),
  )
  return (def) => moves.reduce((sum, { on, move }) => (isHit(on, def) ? sum + move : sum), 0)
}
