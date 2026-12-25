import { OFFICE_TIERS } from '../../src/data/offices'
import { SKILL_TREES } from '../../src/data/skillTrees'
import { catchUp } from '../../src/engine/firmPath'
import type { StaffMember } from '../../src/types/game'
import { beats } from '../checks'
import { clientsEarned, clientsHappy, clientsServed, gainPerYear } from '../measures'
import { serveClients } from '../players'
import { BRANCH_LEVEL, createGame, createTestPerson, withStaff } from '../setups'
import type { Player, Scenario, Variant } from '../types'

const MANAGER_SKILL = 60
/** The two weakest stay at home. */
const TRADERS = [20, 30, 45, 55, 65, 75]
const SERVE_FROM = 40
/** Clients trust experienced people with far more money than beginners. */
const TRADER_LEVEL = 30

const learnBranch = (branchId: string, way: string): string[] =>
  (SKILL_TREES.clientManager?.branches ?? [])
    .filter(({ id }) => id === branchId)
    .flatMap(({ steps }) => steps.filter(({ id, choice }) => !choice || id === way).map(({ id }) => id))

const createManager = (setting: number, perks: string[] = [], items: string[] = [], skill = MANAGER_SKILL): StaffMember => ({
  ...createTestPerson('clientManager', skill),
  id: 'manager',
  level: BRANCH_LEVEL,
  perks: [...perks, ...items],
  items,
  mandate: { budgetShare: 0.5, setting },
})

const createVariant = (id: string, label: string, create: () => StaffMember | null, player?: Player): Variant => ({
  id,
  label,
  create: (seed) => {
    const manager = create()
    const game = createGame(seed, 100_000)
    // Never learn, so that only the clients change.
    const team = TRADERS.map((skill, i): StaffMember => {
      const trader = createTestPerson('trader', skill)
      const mandate = { ...trader.mandate, serves: skill >= SERVE_FROM }
      return { ...trader, level: TRADER_LEVEL, id: `t${i}`, name: `t${i}`, mandate, potential: { limit: skill, guessAt: 0 } }
    })
    const tierId = OFFICE_TIERS.at(-1)?.id ?? game.office.tierId
    return catchUp(withStaff({ ...game, office: { ...game.office, tierId } }, ...team, ...(manager ? [manager] : [])))
  },
  player,
})

const none = createVariant('none', 'Nobody, no clients', () => null)
const byHand = createVariant('hand', 'Nobody, the player sends four', () => null, serveClients(2))
const weak = createVariant('weak', 'Weak manager', () => createManager(0, [], [], 15))
const usual = createVariant('usual', 'Client manager', () => createManager(0))
const small = createVariant('small', 'Many small', () => createManager(-1))
const big = createVariant('big', 'Few big', () => createManager(1))
const networker = createVariant('networker', 'Networker', () => createManager(-1, learnBranch('clients-networker', 'clients-open-evening'), ['business-cards']))
const whale = createVariant('whale', 'Whale hunter', () => createManager(1, learnBranch('clients-whale-hunter', 'clients-only-the-big'), ['gold-pen']))
const matchmaker = createVariant('matchmaker', 'Matchmaker', () => createManager(0, learnBranch('clients-matchmaker', 'clients-calms-storms'), ['guest-book']))

export const clientManager: Scenario = {
  id: 'client-manager',
  question: 'Is a client manager worth a seat, and do the ways to play one differ?',
  setup: `Six traders of level ${TRADER_LEVEL} in the largest office with $100,000, four of them for clients, and a client manager of skill ${MANAGER_SKILL} at level ${BRANCH_LEVEL}. Nobody draws a wage.`,
  years: 4,
  games: 10,
  variants: [none, byHand, weak, usual, small, big, networker, whale, matchmaker],
  measures: [clientsEarned, clientsServed, clientsHappy, gainPerYear],
  checks: [
    beats(usual, weak, clientsEarned, 0, 'A good client manager gets more out of clients than a weak one'),
    beats(networker, usual, clientsEarned, 0, 'A networker brings more than somebody without a build'),
    beats(whale, usual, clientsEarned, 0, 'So does a whale hunter'),
    beats(matchmaker, usual, clientsEarned, 0, 'And a matchmaker'),
  ],
}
