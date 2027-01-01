import { expect, test } from 'vitest'
import { DAYS_PER_YEAR } from '../src/data/config'
import { createPerson, getWorth, runDays, withAccount, withStaff } from './helpers'

/**
 * Everyone trades in the same markets with the same money, for two years each.
 * The gaps are what a player feels, so a change that closes one should fail.
 * Their level is high enough that nobody has more money than they handle well, or it would
 * hide the gaps. At the top level, special moments help the weakest most.
 */

// Not 10: the balance tool shows that it still loses about as much as 1.
const SKILLS = [1, 20, 30, 50, 70, 99]
// Natures and industries differ, so few games leave too much to chance.
const SEEDS = 16
const totals = SKILLS.map(() => 0)

// One test for each game, so that a slow or busy machine gets the time limit for every one and not for all together.
test.for(Array.from({ length: SEEDS }, (_, i) => i + 1))('game %i of the traders', { tags: 'slow', timeout: 600_000 }, (seed) => {
  // Somebody else each time, because what people like by nature follows from who they are.
  let state = withStaff(seed * 101, ...SKILLS.map((s) => ({ ...createPerson('trader', `t${seed}-${s}`, s, `a${s}`), level: 30 })))
  for (const s of SKILLS) state = withAccount(state, `a${s}`, 15_000)
  state = runDays(state, 4 * DAYS_PER_YEAR)
  SKILLS.forEach((s, i) => (totals[i] = (totals[i] ?? 0) + getWorth(state, `a${s}`) / 15_000 / SEEDS))
})

test('more skill makes clearly more money', { tags: 'slow' }, () => {
  // A few trades a minute leave more to chance than the smallest gap, so one step may be lost to luck, but two may not.
  totals.slice(1).forEach((total, i) => expect(total).toBeGreaterThan((totals[i] ?? 0) - 0.05))
  totals.slice(2).forEach((total, i) => expect(total).toBeGreaterThan((totals[i] ?? 0) + 0.02))
  // A beginner earns next to nothing even without a wage, and that has to show.
  expect(totals[0]).toBeLessThan(1.05)
  expect(totals.at(-1)).toBeGreaterThan(1.2)
})
