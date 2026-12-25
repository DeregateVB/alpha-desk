import { findOption, getEventChoice } from '../../data/eventChoices'
import { WORLDS } from '../../data/tabs'
import type {
  ActiveEvent,
  EventChoicesState,
  EventsState,
  JournalEntry,
  JournalKind,
  NewsTip,
  OpenEventChoice,
  StaffMember,
  TipsState,
  UpcomingEvent,
} from '../../types/game'
import { createEventChoices } from '../eventChoiceStage'
import { getEventDefinition, isValidTarget } from '../events'
import { trimJournal } from '../journal'
import type { Market } from '../listings'
import { complete, toNumber, toRecord } from './raw'

/** Events, news and the journal. */

/** Drops events that are over, unknown or on an unknown target. */
export function hydrateEvents(raw: unknown, tick: number, { stocks }: Market): EventsState {
  const saved = toRecord(raw)
  const active = (Array.isArray(saved.active) ? saved.active : []).flatMap((entry): ActiveEvent[] => {
    const { id, eventId, target, strength, startedTick, endTick } = toRecord(entry)
    const start = Math.min(tick, toNumber(startedTick, tick, 0))
    const end = toNumber(endTick, 0, 0)
    if (typeof id !== 'number' || typeof eventId !== 'string') return []
    if (!getEventDefinition(eventId) || !isValidTarget(target, stocks) || end <= tick) return []
    return [
      {
        id,
        eventId,
        target,
        strength: toNumber(strength, 1, 0),
        startedTick: start,
        endTick: end,
      },
    ]
  })
  const upcoming = (Array.isArray(saved.upcoming) ? saved.upcoming : []).flatMap(
    (entry): UpcomingEvent[] => {
      const { id, eventId, target, strength, startTick } = toRecord(entry)
      if (typeof id !== 'number' || typeof eventId !== 'string') return []
      if (!getEventDefinition(eventId) || !isValidTarget(target, stocks)) return []
      return [
        { id, eventId, target, strength: toNumber(strength, 1, 0), startTick: toNumber(startTick, tick, 0) },
      ]
    },
  )
  const lastId = Math.max(0, ...[...active, ...upcoming].map((event) => event.id))
  return { upcoming, active, nextId: Math.max(lastId + 1, toNumber(saved.nextId, 1, 1)) }
}

/** Questions and answers that are not in the game any more are dropped. */
export function hydrateEventChoices(raw: unknown): EventChoicesState {
  const saved = toRecord(raw)
  const [open, nextTick] = [toRecord(saved.open), toRecord(saved.nextTick)]
  const choices = createEventChoices()
  for (const { id: world } of WORLDS) {
    if (nextTick[world] !== undefined) choices.nextTick[world] = toNumber(nextTick[world], 0, 0)
    const { eventId, choiceId, optionId, note, endTick, brought } = toRecord(open[world])
    if (typeof eventId !== 'string' || typeof choiceId !== 'string') continue
    if (getEventChoice(choiceId)?.world !== world) continue
    if (optionId !== null && (typeof optionId !== 'string' || !findOption(choiceId, optionId))) continue
    choices.open[world] = complete<OpenEventChoice>({
      eventId,
      choiceId,
      optionId,
      note: typeof note === 'string' ? note : null,
      endTick: toNumber(endTick, 0, 0),
      brought: toNumber(brought, 0),
    })
  }
  return choices
}

/** Tips of people who left and about unknown events are dropped. */
export function hydrateTips(
  raw: unknown,
  tick: number,
  defaults: TipsState,
  staff: readonly StaffMember[],
  { stocks }: Market,
): TipsState {
  const saved = toRecord(raw)
  const team = new Set(staff.map(({ id }) => id))
  const tips = (Array.isArray(saved.tips) ? saved.tips : []).flatMap((entry): NewsTip[] => {
    const { analystId, storyId, eventId, target, strength, heardTick, dueTick, isPublic } =
      toRecord(entry)
    if (typeof analystId !== 'string' || !team.has(analystId)) return []
    if (typeof eventId !== 'string' || !getEventDefinition(eventId)) return []
    if (!isValidTarget(target, stocks)) return []
    return [
      {
        analystId,
        storyId: typeof storyId === 'number' ? storyId : null,
        eventId,
        target,
        strength: toNumber(strength, 1, 0),
        heardTick: Math.min(tick, toNumber(heardTick, tick, 0)),
        dueTick: toNumber(dueTick, 0, 0),
        isPublic: isPublic === true,
      },
    ]
  })
  const records: TipsState['records'] = {}
  for (const [id, entry] of Object.entries(toRecord(saved.records))) {
    const { right, wrong } = toRecord(entry)
    if (team.has(id)) records[id] = { right: toNumber(right, 0, 0), wrong: toNumber(wrong, 0, 0) }
  }
  return { rngState: toNumber(saved.rngState, defaults.rngState, 0), tips, records }
}

/** Kinds from a removed feature stay: readers pick the kinds they know. */
export function hydrateJournal(raw: unknown): JournalEntry[] {
  return trimJournal(
    (Array.isArray(raw) ? raw : []).flatMap((entry): JournalEntry[] => {
      const { tick, kind, subjectId, label, targetId } = toRecord(entry)
      if (typeof kind !== 'string' || typeof subjectId !== 'string') return []
      return [
        {
          tick: toNumber(tick, 0, 0),
          kind: kind as JournalKind,
          subjectId,
          label: typeof label === 'string' ? label : subjectId,
          targetId: typeof targetId === 'string' ? targetId : null,
        },
      ]
    }),
  )
}
