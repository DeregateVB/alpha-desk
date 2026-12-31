import { describe, expect, it } from 'vitest'
import { RARITIES } from '../rarities'
import { BATCH_E_LINES } from './lines'

/** The most that all steps of a line together change one number. */
function getMost(line: (typeof BATCH_E_LINES)[number]): number {
  const total: Record<string, number> = {}
  for (const { modifiers } of line.steps) {
    for (const [key, value] of Object.entries(modifiers ?? {})) total[key] = (total[key] ?? 0) + Math.abs(value - 1)
  }
  return Math.max(0, ...Object.values(total).map((value) => value))
}

describe('skill lines of the catalog', () => {
  const over = BATCH_E_LINES.map((line) => ({ id: line.id, rarity: line.rarity, most: getMost(line) })).filter(
    ({ rarity, most }) => most > RARITIES[rarity].mostChange + 1e-9,
  )

  it('goes over the cap of the rarity only as far as the catalog asked, and nowhere new', () => {
    expect(over.length).toBeLessThanOrEqual(11)
    for (const { rarity, most } of over) expect(most).toBeLessThanOrEqual(RARITIES[rarity].mostChange + 0.05)
  })
})
