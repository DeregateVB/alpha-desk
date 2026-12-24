import { staysWithin } from '../checks'
import { companyGain, daysInDebt, gain, worstFall } from '../measures'
import type { Scenario, Variant } from '../types'
import { createRunningGame } from './afk'

const alone: Variant = { id: 'alone', label: 'Nobody clicks', create: createRunningGame }

/** Peter's rule: the game is open for hours next to other work, so a long break may never ruin anybody. */
export const unattended: Scenario = {
  id: 'unattended',
  question: 'Does a firm with a factory get through two hours in which nobody clicks?',
  setup: 'A firm with a team and a factory with a few lines, after which the player does something else. AFK mode is off.',
  years: 28,
  games: 8,
  variants: [alone],
  measures: [gain, worstFall, daysInDebt, companyGain],
  checks: [
    staysWithin(alone, gain, 1, Infinity, 'The firm still earns money'),
    staysWithin(alone, worstFall, 0, 0.5, 'The firm never loses most of what it had'),
    staysWithin(alone, daysInDebt, 0, 0.05, 'The firm can pay its costs'),
    staysWithin(alone, companyGain, 1, Infinity, 'The company still earns money'),
  ],
}
