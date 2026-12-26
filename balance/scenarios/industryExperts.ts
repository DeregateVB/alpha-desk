import { ASSET_SECTORS } from '../../src/data/assets'
import { DAYS_PER_YEAR, KNOWLEDGE_DAYS, TICKS_PER_DAY } from '../../src/data/config'
import { holdFocus } from '../../src/engine/focus'
import { getHandledMoney } from '../../src/engine/handledMoney'
import { getMarket } from '../../src/engine/listings'
import { getPositions } from '../../src/engine/positions'
import type { GameState, StaffMember } from '../../src/types/game'
import { percent } from '../format'
import { createGame, createTestPerson, withStaff } from '../setups'
import { isNumber, mean, standardError } from '../statistics'
import type { Check, Measure, Scenario, Variant } from '../types'

/**
 * Generalists and an expert for every industry work for one firm in one world, with more money than
 * they can handle. Afterwards it is known which industries did well, so that experts in a good and
 * in a bad one can be compared with generalists who lived through the same.
 */
const CASH = 1_000_000_000
/** Industries with enough companies to work in. */
const LEAST_STOCKS = 4
const BEST = 3

const STAGES = [
  { id: 'early', label: 'Early firm (skill 35, level 15, knows 70%)', skill: 35, level: 15, share: 0.7 },
  { id: 'later', label: 'Later firm (skill 75, level 90, knows 95%)', skill: 75, level: 90, share: 0.95 },
]

const getFields = (state: GameState): string[] =>
  ASSET_SECTORS.filter((sector) => getMarket(state).stocks.filter((def) => def.sector === sector).length >= LEAST_STOCKS)

const variants = STAGES.map(({ id, label, skill, level, share }): Variant => ({
  id,
  label,
  create: (seed) => {
    const empty = createGame(seed, CASH)
    const model = { ...createTestPerson('trader', skill), level }
    const fields = getFields(empty)
    const people = fields.flatMap((sector): StaffMember[] => [
      { ...model, id: `wide:${sector}`, name: `wide ${sector}`, assignment: { scope: 'macro' } },
      { ...model, id: `new:${sector}`, name: `new ${sector}`, assignment: { scope: 'sector', sector } },
      { ...model, id: `expert:${sector}`, name: `expert ${sector}`, assignment: { scope: 'sector', sector } },
    ])
    const days = (KNOWLEDGE_DAYS * share) / (1 - share)
    const state = withStaff(empty, ...people.map((person) => ({ ...person, mandate: { budgetShare: 1 } })))
    return people.reduce((now, person) => holdFocus(now, person.id), {
      ...state,
      knowledge: Object.fromEntries(fields.map((sector) => [`expert:${sector}`, { [sector]: days }])),
    })
  },
}))

function getEarned(state: GameState, member: StaffMember): number {
  const open = getPositions(state, member).reduce((sum, { assetId, shares, costBasis }) => sum + shares * (state.assets[assetId]?.price ?? 0) - costBasis, 0)
  return member.record.grossAlpha - member.record.tradingCosts + open
}

type Pick = 'all' | 'good' | 'bad'

/** What a kind of trader earns a year, as a part of what somebody without knowledge handles. */
const earns = (kind: string, pick: Pick, label: string): Measure => ({
  id: `${kind}-${pick}`,
  label,
  format: percent,
  start: (before) => {
    const [first] = before.staff
    const usual = first ? getHandledMoney(first) : 1
    return {
      read: (state) => {
        const { stocks, byId } = getMarket(state)
        const rise = (sector: string) =>
          mean(stocks.filter((def) => def.sector === sector && before.assets[def.id] && byId.has(def.id)).map(({ id }) => Math.log((state.assets[id]?.price ?? 1) / (before.assets[id]?.price ?? 1))))
        const ranked = getFields(before).map((sector) => ({ sector, rise: rise(sector) })).sort((a, b) => b.rise - a.rise)
        const chosen = pick === 'all' ? ranked : pick === 'good' ? ranked.slice(0, BEST) : ranked.slice(-BEST)
        const years = (state.tick - before.tick) / TICKS_PER_DAY / DAYS_PER_YEAR
        return mean(chosen.flatMap(({ sector }) => state.staff.filter(({ id }) => id === `${kind}:${sector}`)).map((member) => getEarned(state, member))) / usual / years
      },
    }
  },
})

/** Within each game, because two worlds differ more than two traders do. */
const between = (one: string, other: string, least: number, most: number, text: string): Check => (results) => {
  const gaps = variants.flatMap(({ id }) => results(id, one).flatMap((value, i) => {
    const base = results(id, other)[i]
    return isNumber(value) && isNumber(base) ? [value - base] : []
  }))
  const [gap, margin] = [mean(gaps), 2 * standardError(gaps)]
  const verdict = gap - margin >= least && gap + margin <= most ? 'ok' : gap + margin < least || gap - margin > most ? 'problem' : 'unclear'
  return { verdict, text: `${text}: ${percent(gap)} ± ${percent(margin)} a year, should be ${percent(least)} to ${percent(most)}.` }
}

export const industryExperts: Scenario = {
  id: 'industry-experts',
  question: 'Are experts strong in a good industry, weaker in a bad one, and no must?',
  setup: 'For each industry one generalist, one newcomer and one expert, all in the same firm with more money than they can handle.',
  years: 4,
  games: 12,
  variants,
  measures: [
    earns('wide', 'all', 'Generalists'),
    earns('new', 'all', 'Newcomers in a field'),
    earns('expert', 'all', 'Experts'),
    earns('expert', 'good', 'Experts, 3 best fields'),
    earns('expert', 'bad', 'Experts, 3 worst fields'),
  ],
  checks: [
    between('expert-all', 'wide-all', -0.03, 0.03, 'Experts against generalists'),
    between('expert-good', 'wide-all', 0.03, 1, 'Experts in a good field against generalists'),
    between('expert-bad', 'wide-all', -1, -0.03, 'Experts in a bad field against generalists'),
    between('expert-all', 'new-all', 0.02, 1, 'Experts against newcomers'),
  ],
}
