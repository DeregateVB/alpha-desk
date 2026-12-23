import { EXTRA_MONEY_SHARES } from '../../src/data/config'
import { beats } from '../checks'
import { groupProfit, groupResult } from '../measures'
import { giveExtraMoney } from '../players'
import { withoutEvents } from '../setups'
import type { Scenario, Variant } from '../types'
import { createSupplierGroup } from './subsidiaries'

const SKILLS = [20, 85]
const SHARES = [0, 0.01, Math.max(...EXTRA_MONEY_SHARES)]

const createVariant = (skill: number, share: number): Variant => ({
  id: `ceo-${skill}-${share}`,
  label: `CEO ${skill}, ${share === 0 ? 'no extra money' : `${share * 100}% of sales`}`,
  create: (seed) => createSupplierGroup(seed, skill),
  player: giveExtraMoney(share),
  world: withoutEvents,
})
const groups = SKILLS.map((skill) => SHARES.map((share) => createVariant(skill, share)))
const [weak, strong] = groups as Variant[][]
const [weakNone, weakSome] = weak as Variant[]
const [strongNone, strongSome, strongMost] = strong as Variant[]

export const extraMoney: Scenario = {
  id: 'extra-money',
  question: 'When does extra money for a subsidiary pay off?',
  setup: 'A car maker owns a supplier from the first day and gives it a share of its sales on top. No events.',
  years: 5,
  games: 16,
  variants: groups.flat(),
  measures: [groupResult, groupProfit],
  checks: [
    beats(strongSome!, strongNone!, groupResult, 0, 'A good CEO makes something of it'),
    beats(strongSome!, strongMost!, groupResult, 0, 'More and more money does not help more and more'),
    beats(weakNone!, weakSome!, groupResult, 0, 'A weak CEO wastes it'),
  ],
}
