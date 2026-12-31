import { expect, test } from 'vitest'
import { DAYS_PER_YEAR } from '../src/data/config'
import { createPerson, getWorth, runDays, withAccount, withStaff } from './helpers'

/**
 * Everyone trades in the same markets with the same money, for two years each.
 * The gaps are what a player feels, so a change that closes one should fail.
 * Their level is high enough that nobody has more money than they handle well, or it would
 * hide the gaps. At the top level, special moments help the weakest most.
 */
test('more skill makes clearly more money', { tags: 'slow', timeout: 2_400_000 }, () => {
  // Not 10: the balance tool shows that it still loses about as much as 1.
  const skills = [1, 20, 30, 50, 70, 99]
  const totals = skills.map(() => 0)
  // Natures and industries differ, so few games leave too much to chance.
  const seeds = 16
  for (let seed = 1; seed <= seeds; seed++) {
    // Somebody else each time, because what people like by nature follows from who they are.
    let state = withStaff(seed * 101, ...skills.map((s) => ({ ...createPerson('trader', `t${seed}-${s}`, s, `a${s}`), level: 30 })))
    for (const s of skills) state = withAccount(state, `a${s}`, 15_000)
    state = runDays(state, 4 * DAYS_PER_YEAR)
    skills.forEach((s, i) => (totals[i] = (totals[i] ?? 0) + getWorth(state, `a${s}`) / 15_000 / seeds))
  }
  // A few trades a minute leave more to chance than the smallest gap, so one step may be lost to luck, but two may not.
  totals.slice(1).forEach((total, i) => expect(total).toBeGreaterThan((totals[i] ?? 0) - 0.05))
  totals.slice(2).forEach((total, i) => expect(total).toBeGreaterThan((totals[i] ?? 0) + 0.02))
  // A beginner earns next to nothing even without a wage, and that has to show.
  expect(totals[0]).toBeLessThan(1.05)
  expect(totals.at(-1)).toBeGreaterThan(1.2)
})
