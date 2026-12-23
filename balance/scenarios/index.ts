import type { Scenario } from '../types'
import { career } from './career'
import { events } from './events'
import { factory } from './factory'
import { hedgeFund } from './hedgeFund'
import { hiddenGems } from './hiddenGems'
import { keyPeople } from './keyPeople'
import { newsTips } from './newsTips'
import { officeTiers } from './offices'
import { ownStock } from './ownStock'
import { recovery } from './recovery'
import { skill } from './skill'
import { skillTrees } from './skillTrees'
import { wages } from './wages'

/** Every question the tool can answer. Nothing else names a scenario. */
export const SCENARIOS: readonly Scenario[] = [
  skill,
  skillTrees,
  wages,
  events,
  officeTiers,
  career,
  recovery,
  factory,
  keyPeople,
  ownStock,
  hedgeFund,
  hiddenGems,
  newsTips,
]
