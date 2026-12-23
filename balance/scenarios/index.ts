import type { Scenario } from '../types'
import { career } from './career'
import { events } from './events'
import { officeTiers } from './offices'
import { skill } from './skill'
import { wages } from './wages'

/** Every question the tool can answer. Nothing else names a scenario. */
export const SCENARIOS: readonly Scenario[] = [skill, wages, events, officeTiers, career]
