import { CEO_ROLE } from '../../src/engine/management'
import { getPossibleTraits } from '../../src/engine/traits'
import { groupProfit, groupResult } from '../measures'
import { withoutEvents } from '../setups'
import { isNumber, mean } from '../statistics'
import type { Check, Scenario, Variant } from '../types'
import { createGroup, SITUATIONS, type Situation } from './subsidiaries'

/** No CEO may bring their owner more than this on top. */
const MOST = 0.5

const createVariant = (situation: Situation, traits: string[], name: string): Variant => ({
  id: `${situation.id}-${traits.join()}`,
  label: `${name}: ${situation.label}`,
  create: (seed) => createGroup(seed, situation, 60, [], traits),
  world: withoutEvents,
})

const entries = getPossibleTraits(CEO_ROLE).filter(
  ({ rarity, roles }) => rarity === 'mythical' || (rarity === 'legendary' && roles?.length === 1),
)
const groups = SITUATIONS.map((situation) => ({
  situation,
  none: createVariant(situation, [], 'Nothing special'),
  own: entries.map(({ id, name }) => createVariant(situation, [id], name)),
}))

export const ceoTraits: Scenario = {
  id: 'ceo-traits',
  question: 'Is a CEO with one of the rarest perks clearly better, without being a must?',
  setup: 'As in `subsidiaries`, with a CEO of skill 60 who never learns anything else.',
  years: 5,
  games: 8,
  variants: groups.flatMap(({ none, own }) => [none, ...own]),
  measures: [groupResult, groupProfit],
  checks: entries.map(
    ({ name, rarity }, i): Check =>
      (results) => {
        const worthOf = ({ id }: Variant) => mean(results(id, groupResult.id).filter(isNumber))
        const gains = groups.flatMap(({ none, own }) => {
          const variant = own[i]
          return variant ? [worthOf(variant) / worthOf(none) - 1] : []
        })
        const list = gains.map((gain) => `${(gain * 100).toFixed(1)}%`).join(', ')
        return {
          verdict: Math.max(...gains) > 0 && Math.max(...gains) <= MOST ? 'ok' : 'problem',
          text: `${name} (${rarity}) changes what the company brings its owner by ${list}.`,
        }
      },
  ),
}
