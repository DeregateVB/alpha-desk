import { SCENARIOS } from './scenarios'
import { readTogether } from './together'
import type { Scenario } from './types'

/**
 * Questions that are asked once and then thrown away. Git ignores the folder, so a file with
 * `export const scenario: Scenario` in it needs no place in the list, no test and no cleaning up.
 */
const FILES = import.meta.glob<{ scenario: Scenario }>('./scratch/*.ts', { eager: true })
export const SCRATCH: readonly Scenario[] = Object.values(FILES).map(({ scenario }) => scenario)

export const findScenario = (id: string): Scenario | undefined =>
  readTogether(id) ?? [...SCENARIOS, ...SCRATCH].find((scenario) => scenario.id === id)
