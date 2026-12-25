import { OFFICE_TIERS } from '../../src/data/offices'
import { SKILL_TREES } from '../../src/data/skillTrees'
import { catchUp } from '../../src/engine/firmPath'
import type { StaffMember } from '../../src/types/game'
import { beats } from '../checks'
import { dealsDone, dealsEarned, earlyDeals, earlyGain, gainPerYear, perDeal } from '../measures'
import { BRANCH_LEVEL, createGame, createTestPerson, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const DEALMAKER_SKILL = 60
const MONEY = 400_000

const learnBranch = (branchId: string, way: string): string[] =>
  (SKILL_TREES.dealmaker?.branches ?? [])
    .filter(({ id }) => id === branchId)
    .flatMap(({ steps }) => steps.filter(({ id, choice }) => !choice || id === way).map(({ id }) => id))

const createDealmaker = (setting: number, perks: string[] = [], items: string[] = [], skill = DEALMAKER_SKILL, traits: string[] = []): StaffMember => {
  const person = createTestPerson('dealmaker', skill)
  return {
    ...person,
    id: 'dealmaker',
    level: BRANCH_LEVEL,
    perks: [...perks, ...items],
    items,
    traits,
    potential: { limit: skill, guessAt: 0 },
    mandate: { ...person.mandate, setting },
  }
}

const createVariant = (id: string, label: string, create: () => StaffMember | null): Variant => ({
  id,
  label,
  create: (seed) => {
    const dealmaker = create()
    const game = createGame(seed, MONEY)
    const team = [45, 50, 55, 60].map((skill, i): StaffMember => ({
      ...createTestPerson('trader', skill), level: 30, id: `t${i}`, name: `t${i}`, potential: { limit: skill, guessAt: 0 },
    }))
    const tierId = OFFICE_TIERS.at(-1)?.id ?? game.office.tierId
    return catchUp(withStaff({ ...game, office: { ...game.office, tierId } }, ...team, ...(dealmaker ? [dealmaker] : [])))
  },
})

const none = createVariant('none', 'Nobody', () => null)
const weak = createVariant('weak', 'Weak dealmaker', () => createDealmaker(0, [], [], 15))
const usual = createVariant('usual', 'Dealmaker', () => createDealmaker(0))
const safe = createVariant('safe', 'Safe', () => createDealmaker(-1))
const wild = createVariant('wild', 'Wild', () => createDealmaker(1))
const bargain = createVariant('bargain', 'Bargain hunter', () => createDealmaker(-0.5, learnBranch('deals-bargain-hunter', 'deals-walks-to-the-door'), ['chess-clock'], undefined, ['poker-face']))
const door = createVariant('door', 'Door opener', () => createDealmaker(0, learnBranch('deals-door-opener', 'deals-rings-the-bell'), ['sealed-invitation'], undefined, ['old-friends']))
const gambler = createVariant('gambler', 'Gambler', () => createDealmaker(1, learnBranch('deals-gambler', 'deals-double-or-nothing'), ['lucky-coin'], undefined, ['loves-the-thrill']))

export const dealmaker: Scenario = {
  id: 'dealmaker',
  question: 'Is a dealmaker worth a seat, and do the ways to play one differ?',
  setup: `Four traders of level 30 in the largest office with $${MONEY.toLocaleString('en-US')}, and a dealmaker of skill ${DEALMAKER_SKILL} at level ${BRANCH_LEVEL}. Nobody draws a wage.`,
  years: 5,
  games: 9,
  variants: [none, weak, usual, safe, wild, bargain, door, gambler],
  measures: [dealsEarned, dealsDone, earlyDeals, earlyGain, perDeal, gainPerYear],
  checks: [
    beats(usual, weak, dealsEarned, 0, 'A good dealmaker earns more than a weak one'),
    beats(bargain, usual, dealsEarned, 0, 'A bargain hunter earns more than somebody without a build'),
    beats(door, usual, dealsEarned, 0, 'So does a door opener'),
    beats(gambler, usual, dealsEarned, 0, 'And a gambler'),
  ],
}
