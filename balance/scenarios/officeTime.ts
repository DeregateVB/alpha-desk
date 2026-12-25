import { FIRM_ID } from '../../src/engine/accounts'
import { OFFICE_TIERS } from '../../src/data/offices'
import { SKILL_TREES } from '../../src/data/skillTrees'
import { getOutput, isWorking } from '../../src/engine/staffMember'
import { getUpkeepBreakdown } from '../../src/engine/upkeep'
import type { GameState, StaffMember } from '../../src/types/game'
import { beats } from '../checks'
import { gainPerYear } from '../measures'
import { BRANCH_LEVEL, createGame, createTestPerson, withStaff } from '../setups'
import type { Measure, Scenario, Variant } from '../types'

const MANAGER_SKILL = 60
const TRADERS = [30, 40, 50, 60, 70, 80]

const learnBranch = (branchId: string, way = ''): string[] =>
  (SKILL_TREES.officeManager?.branches ?? [])
    .filter(({ id }) => id === branchId)
    .flatMap(({ steps }) => steps.filter(({ id, choice }) => !choice || id === way).map(({ id }) => id))

const createManager = (setting: number, perks: string[] = [], items: string[] = []): StaffMember => ({
  ...createTestPerson('officeManager', MANAGER_SKILL),
  id: 'host',
  level: BRANCH_LEVEL,
  perks: [...perks, ...items],
  items,
  mandate: { budgetShare: 0.5, setting },
})

const createVariant = (id: string, label: string, create: () => StaffMember | null): Variant => ({
  id,
  label,
  create: (seed) => {
    const manager = create()
    const game = createGame(seed, 1_000_000)
    // Never learn, so that only the work itself changes.
    const team = TRADERS.map((skill, i) => ({ ...createTestPerson('trader', skill), id: `t${i}`, name: `t${i}`, potential: { limit: skill, guessAt: 0 } }))
    const tierId = OFFICE_TIERS.at(-1)?.id ?? game.office.tierId
    return withStaff({ ...game, office: { ...game.office, tierId } }, ...team, ...(manager ? [manager] : []))
  },
})

const none = createVariant('none', 'Nobody', () => null)
const usual = createVariant('usual', 'Office manager', () => createManager(0))
const rest = createVariant('rest', 'Rest', () => createManager(-1))
const output = createVariant('output', 'Output', () => createManager(1))
const host = createVariant('host', 'Host', () => createManager(-1, learnBranch('office-good-host', 'office-heart'), ['coffee-machine']))
const conductor = createVariant('conductor', 'Conductor', () => createManager(1, learnBranch('office-conductor', 'office-drummer'), ['wall-planner']))
const pincher = createVariant('pincher', 'Penny-pincher', () => createManager(0, learnBranch('office-penny-pincher'), ['bunch-of-keys']))

/** The average over all days of something that a state tells. */
const averageOf = (id: string, label: string, format: (value: number) => string, read: (state: GameState) => number): Measure => ({
  id,
  label,
  format,
  start: () => {
    let [sum, days] = [0, 0]
    return {
      watch: (state) => {
        sum += read(state)
        days++
      },
      read: () => sum / Math.max(1, days),
    }
  },
})

const getTraders = ({ staff }: GameState) => staff.filter(({ role }) => role === 'trader')

/** Luck hardly changes this one. Somebody who is away does nothing. */
const work = averageOf('work', 'Work done by traders', (value) => `${(value * 100).toFixed(1)}%`, (state) =>
  getTraders(state).reduce((sum, trader) => sum + (isWorking(trader) ? getOutput(trader) : 0), 0) / TRADERS.length)
const morale = averageOf('morale', 'Morale', (value) => `${(value * 100).toFixed(1)}%`, (state) =>
  getTraders(state).reduce((sum, trader) => sum + trader.morale, 0) / TRADERS.length)
const costs = averageOf('costs', 'Office costs a minute', (value) => `$${value.toFixed(0)}`, (state) => {
  const { rent, cleaning } = getUpkeepBreakdown(state, FIRM_ID)
  return rent + cleaning
})

export const officeTime: Scenario = {
  id: 'office-time',
  question: 'Do the ways to use an office manager differ, each with something it does best?',
  setup: `Six traders in the largest office with $1,000,000, and an office manager of skill ${MANAGER_SKILL} at level ${BRANCH_LEVEL}. Nobody draws a wage.`,
  years: 1,
  games: 10,
  variants: [none, usual, rest, output, host, conductor, pincher],
  measures: [work, morale, costs, gainPerYear],
  checks: [
    beats(usual, none, work, 0.02, 'An office manager gets more done'),
    beats(conductor, usual, work, 0.03, 'A conductor gets even more done'),
    beats(host, usual, morale, 0.02, 'People are happiest with a host'),
  ],
}
