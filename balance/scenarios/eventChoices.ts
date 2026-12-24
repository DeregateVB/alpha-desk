import { TICKS_PER_DAY } from '../../src/data/config'
import { EVENT_CHOICES, type EventChoice } from '../../src/data/eventChoices'
import { answerEvent } from '../../src/engine/actions'
import { createEventsState, startEvent } from '../../src/engine/events'
import { getXpToNextLevel } from '../../src/engine/experience'
import { getMainCompany } from '../../src/engine/factory'
import { getSector } from '../../src/engine/goods'
import type { EventTarget, GameState } from '../../src/types/game'
import { beats } from '../checks'
import { count } from '../format'
import { burnoutsPerYear, factoryProfit, factoryWorth, gain } from '../measures'
import { withHabits } from '../players'
import { createGame, createTestFactory, createTestPerson, withStaff } from '../setups'
import { mean } from '../statistics'
import type { Measure, Player, Scenario, Variant } from '../types'

/** Late enough for a factory to have its workers. */
const EVENT_DAY = 200

/** One event and nothing else, so that little else differs between two answers. */
const startOnce =
  (eventId: string) =>
  (state: GameState): GameState => {
    if (state.tick !== EVENT_DAY * TICKS_PER_DAY) return { ...state, events: { ...state.events, upcoming: [] } }
    const main = getMainCompany(state)
    const target: EventTarget =
      main ? { reach: 'sector', sector: getSector(main.company) ?? '' } : { reach: 'market' }
    return startEvent({ ...state, events: createEventsState() }, eventId, target)
  }

/** Always the same answer. */
const answer =
  (world: EventChoice['world'], optionId: string | null): Player =>
  (state) => {
    const result = answerEvent(state, world, optionId)
    return result.ok ? result.state : state
  }

interface Situation {
  id: string
  label: string
  create: (seed: number) => GameState
}

const createTeam = (size: number, burnout: number) => (seed: number) =>
  withStaff(
    createGame(seed, 50_000 * size),
    ...Array.from({ length: size }, (_, index) => {
      const person = createTestPerson('trader', 50)
      return { ...person, id: `${person.id}-${index}`, burnout }
    }),
  )

/** What the people learned. */
const teamLevel: Measure = {
  id: 'teamLevel',
  label: 'Average level',
  format: count,
  start: () => ({
    read: ({ staff }) => mean(staff.map((member) => member.level + member.xp / getXpToNextLevel(member.level))),
  }),
}

const createFactory =
  (spare: number) =>
  (seed: number): GameState => {
    const state = createTestFactory(seed, { industryId: 'food', lines: 12, tierId: 'plant', managerId: 'manager-raul', budget: 0 })
    const main = getMainCompany(state)
    if (!main) return state
    const { revenueAnnual, demandAnnual } = main.company
    const company = { ...main.company, revenueAnnual: revenueAnnual * spare, demandAnnual: demandAnnual * spare }
    return { ...state, companies: { ...state.companies, [main.id]: company } }
  }

const SITUATIONS: Readonly<Record<EventChoice['world'], readonly Situation[]>> = {
  firm: [
    { id: 'fresh', label: 'three fresh traders', create: createTeam(3, 0) },
    { id: 'tired', label: 'eight tired traders', create: createTeam(8, 0.5) },
  ],
  company: [
    { id: 'full', label: 'full lines', create: createFactory(1.1) },
    { id: 'spare', label: 'spare lines', create: createFactory(0.6) },
  ],
}

function createScenario(
  world: EventChoice['world'],
  events: Readonly<Record<string, string>>,
  measures: readonly Measure[],
  years: number,
  games: number,
): Scenario {
  const choices = EVENT_CHOICES.filter((choice) => choice.world === world)
  const variants: Variant[] = SITUATIONS[world].flatMap((situation) =>
    choices.flatMap((choice) =>
      [{ id: 'usual', name: choice.usual }, ...choice.options].map(({ id, name }) => ({
        id: `${situation.id}-${choice.id}-${id}`,
        label: `${situation.label}, ${choice.id.replace('-', ' ')}: ${name}`,
        create: situation.create,
        player: withHabits(answer(world, id === 'usual' ? null : id)),
        world: startOnce(events[choice.id] ?? ''),
      })),
    ),
  )
  const find = (id: string): Variant => variants.find((variant) => variant.id === id) as Variant
  const main = measures[0] as Measure
  return {
    id: `event-choices-${world}`,
    question: `Is there a right and a wrong moment for each decision of the ${world}?`,
    setup: 'One event after a while, and nothing else happens in the world. How worth it an answer is shows some time later.',
    years,
    games,
    variants,
    measures,
    checks:
      world === 'firm'
        ? [
            beats(find('fresh-falling-market-all-hands'), find('fresh-falling-market-usual'), teamLevel, 0, 'A fresh team learns a lot on hard days'),
            beats(find('tired-rising-market-usual'), find('tired-rising-market-slow-down'), burnoutsPerYear, 1, 'Taking it slow saves a tired team from burnouts'),
            beats(find('tired-rising-market-usual'), find('tired-rising-market-slow-down'), teamLevel, 0, 'Taking it slow costs experience'),
          ]
        : [
            beats(find('full-more-buyers-raise-prices'), find('full-more-buyers-win-customers'), main, 0, 'With full lines, higher prices are better than more customers'),
            beats(find('spare-more-buyers-win-customers'), find('spare-more-buyers-raise-prices'), main, 0, 'With spare lines, more customers are better'),
            beats(find('spare-fewer-buyers-cut-prices'), find('spare-fewer-buyers-usual'), main, 0, 'With spare lines, lower prices pay off'),
            beats(find('full-fewer-buyers-usual'), find('full-fewer-buyers-cut-prices'), main, 0, 'With full lines, lower prices are a mistake'),
          ],
  }
}

export const firmEventChoices = createScenario(
  'firm',
  { 'falling-market': 'market-panic', 'rising-market': 'relief-rally' },
  [gain, teamLevel, burnoutsPerYear],
  2,
  16,
)
export const companyEventChoices = createScenario(
  'company',
  { 'more-buyers': 'sector-boom', 'fewer-buyers': 'sector-slowdown' },
  [factoryWorth, factoryProfit],
  3.5,
  16,
)
