import { SKILL_BOOKS, TITLES } from '../data/honours'
import { ABILITIES } from '../data/abilities'
import { ETFS } from '../data/assets'
import { CLIENT_TYPES } from '../data/clients'
import { COURSES } from '../data/courses'
import { EQUIPMENT } from '../data/equipment'
import { EVENTS } from '../data/events'
import { FEATURES } from '../data/features'
import { FREIGHT_OFFERS } from '../data/freight'
import { INDUSTRIES } from '../data/industries'
import { PERSONAL_ITEMS } from '../data/items'
import { KEY_POSTS } from '../data/keyPeople'
import { LIFE_GOALS } from '../data/lifeGoals'
import { MANAGEMENT_POSTS } from '../data/management'
import { MINES } from '../data/mines'
import { ROLES } from '../data/roles'
import { ROOMS } from '../data/rooms'
import { SITE_UPGRADES } from '../data/siteUpgrades'
import { SKILL_STEPS } from '../data/skillTrees'
import { STAFF_TASKS } from '../data/staffTypes'
import { TRAITS } from '../data/traits'
import { DEPARTMENTS } from './departments'
import { EXTRA_USES } from './extraMoney'
import { SIGNALS } from './signals'
import { getSwitchedOff, getSwitchKey, type SwitchKind } from './switches'

/** Everything that `switches.ts` can turn off, by name. Read by the dev tab, the balance tool and tests. */

interface SwitchEntry {
  id: string
  name: string
  note?: string
}

export interface SwitchGroup {
  kind: SwitchKind
  label: string
  entries: readonly SwitchEntry[]
}

/** A new kind of entry needs a word in `SwitchKind`, a group here, and one place that asks for it. */
export const SWITCH_GROUPS: readonly SwitchGroup[] = [
  {
    kind: 'feature',
    label: 'Whole features',
    entries: Object.entries(FEATURES).map(([id, { name, whenOff }]) => ({ id, name, note: whenOff })),
  },
  { kind: 'role', label: 'Staff', entries: Object.values(ROLES).map(({ id, plural }) => ({ id, name: plural })) },
  { kind: 'job', label: 'Jobs in a company', entries: [...KEY_POSTS, ...MANAGEMENT_POSTS] },
  {
    kind: 'task',
    label: 'What staff types do',
    entries: Object.entries(STAFF_TASKS).map(([id, { name }]) => ({ id, name })),
  },
  { kind: 'department', label: 'Departments', entries: DEPARTMENTS },
  { kind: 'equipment', label: 'Office gear', entries: EQUIPMENT },
  { kind: 'room', label: 'Rooms', entries: ROOMS },
  {
    kind: 'signal',
    label: 'What traders look at',
    entries: SIGNALS.map(({ id, buyReason }) => ({ id, name: buyReason })),
  },
  { kind: 'client', label: 'Clients', entries: CLIENT_TYPES },
  { kind: 'course', label: 'Courses', entries: COURSES },
  { kind: 'lifeGoal', label: 'Goals in life', entries: LIFE_GOALS },
  { kind: 'industry', label: 'Industries', entries: INDUSTRIES },
  { kind: 'siteUpgrade', label: 'Site upgrades', entries: SITE_UPGRADES },
  { kind: 'mine', label: 'Mines', entries: MINES },
  { kind: 'freightOffer', label: 'Shipping contracts', entries: FREIGHT_OFFERS },
  {
    kind: 'extraUse',
    label: 'What CEOs do with extra money',
    entries: EXTRA_USES.map(({ id, label }) => ({ id, name: label })),
  },
  { kind: 'fund', label: 'Funds that people buy', entries: ETFS },
  { kind: 'perk', label: 'Personal items', entries: PERSONAL_ITEMS },
  { kind: 'perk', label: 'Born perks', entries: TRAITS },
  { kind: 'perk', label: 'Skill steps', entries: SKILL_STEPS },
  { kind: 'perk', label: 'Title perks', entries: TITLES },
  { kind: 'perk', label: 'Skill books', entries: SKILL_BOOKS },
  {
    kind: 'ability',
    label: 'Special abilities',
    entries: Object.entries(ABILITIES).map(([id, { name }]) => ({ id, name })),
  },
  { kind: 'event', label: 'Events', entries: EVENTS },
]

export const SWITCH_KEYS: readonly string[] = SWITCH_GROUPS.flatMap(({ kind, entries }) =>
  entries.map(({ id }) => getSwitchKey(kind, id)),
)

const KNOWN = new Set(SWITCH_KEYS)

export const isSwitchKey = (key: unknown): key is string => typeof key === 'string' && KNOWN.has(key)

/** For the start of the program. A switch of something that is gone is left out. */
export const readSwitches = (text: string | null): string[] => {
  try {
    const raw: unknown = JSON.parse(text ?? '[]')
    return Array.isArray(raw) ? raw.filter(isSwitchKey) : []
  } catch {
    return []
  }
}

/** All that is off once this one is turned the other way. */
export const flipSwitch = (key: string): string[] => {
  const off = getSwitchedOff()
  return off.includes(key) ? off.filter((other) => other !== key) : [...off, key]
}
