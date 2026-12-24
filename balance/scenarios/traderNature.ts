import { beats } from '../checks'
import { returnPerYear, worstFall } from '../measures'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'
import { createHeld, middle, seconds } from './pace'

const createTrader = (id: string, label: string, traits: string[] = []): Variant => ({
  id,
  label,
  create: (seed) =>
    withStaff(createGame(seed, 60_000), { ...createTestPerson('trader', 40), level: 10, traits }),
})
const none = createTrader('none', 'Nothing special')
const patient = createTrader('patient', 'Patient', ['patient'])
const diamond = createTrader('diamond-hands', 'Diamond hands', ['diamond-hands'])
const paper = createTrader('paper-hands', 'Paper hands', ['paper-hands'])

export const traderNature: Scenario = {
  id: 'trader-nature',
  question: 'Do patience and holding on change how someone trades, without deciding everything?',
  setup: 'One average trader without a wage and $60,000, on the whole market.',
  years: 5,
  games: 16,
  variants: [none, patient, diamond, paper],
  measures: [returnPerYear, worstFall, createHeld('held', 'Usually held for', seconds, middle)],
  checks: [patient, diamond, paper].flatMap((variant) => [
    beats(variant, none, returnPerYear, -0.04, `${variant.label} is not too bad`),
    beats(none, variant, returnPerYear, -0.04, `${variant.label} is not too good`),
  ]),
}
