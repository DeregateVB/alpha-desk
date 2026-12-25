import { CONTRIBUTIONS } from '../src/data/contributions'
import { describe, expect, it, test } from 'vitest'
import { TEAM_PLACES } from '../src/data/teams'
import { TEAM_WISHES } from '../src/data/wishes'
import { getTeamsView } from '../src/engine/teamsView'
import { ASSETS } from '../src/data/assets'
import { SIZING_MODES, TRIGGERS } from '../src/data/automation'
import { EQUIPMENT } from '../src/data/equipment'
import { EVENT_CHOICES } from '../src/data/eventChoices'
import { EVENTS } from '../src/data/events'
import { GOODS } from '../src/data/goods'
import { INDUSTRIES } from '../src/data/industries'
import { KEY_POSTS } from '../src/data/keyPeople'
import { MANAGEMENT_POSTS } from '../src/data/management'
import { COURSES } from '../src/data/courses'
import { CLIENT_TYPES } from '../src/data/clients'
import { FIRM_MILESTONES, FIRM_STAGES } from '../src/data/firmStages'
import { MINES } from '../src/data/mines'
import { OFFICE_TIERS } from '../src/data/offices'
import { PERKS } from '../src/data/perks'
import { REGIMES } from '../src/data/regimes'
import { ROLES } from '../src/data/roles'
import { SECTORS } from '../src/data/sectors'
import { REGIONS } from '../src/data/regions'
import { SITE_TIERS } from '../src/data/sites'
import { SITE_UPGRADES } from '../src/data/siteUpgrades'
import { SKILL_LINES } from '../src/data/skillLines'
import { SKILL_TREES } from '../src/data/skillTrees'
import { ARCHETYPES_BY_ID, STAFF_CANDIDATES } from '../src/data/staff'
import { STARTUP_CUSTOMERS, STARTUP_PLACES, STARTUP_TOOLS } from '../src/data/startup'
import { WORLDS } from '../src/data/tabs'
import { WISHES } from '../src/data/wishes'
import { WORKER_TIERS } from '../src/data/workers'
import { getBriefingView } from '../src/engine/briefingView'
import { getCompanyPage } from '../src/engine/companyPage'
import { DEPARTMENTS } from '../src/engine/departments'
import { getFactoryView } from '../src/engine/factoryView'
import { getFundView } from '../src/engine/fundView'
import { getMaterialsView } from '../src/engine/materialsView'
import { getNeeds } from '../src/engine/needs'
import { getOverview } from '../src/engine/overview'
import { PLAYER_ID } from '../src/engine/ownership'
import { migrateSave } from '../src/engine/save'
import { getScoutingView } from '../src/engine/scoutingView'
import {
  getAutomationTabView,
  getHudView,
  getMarketRows,
  getOfficeTabView,
  getStaffTabView,
} from '../src/engine/selectors'
import { getStartupView } from '../src/engine/startupView'
import { getGroupView } from '../src/engine/subsidiaryView'
import type { GameState } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'
import everySystem from './saves/every-system-v5.json'
import garage from './saves/garage-v7.json'

/**
 * Saves of real games from earlier versions of the code. They are never changed. When a
 * system is new, add a save that uses it, so that later versions have to load it too.
 */
const SAVES = import.meta.glob<{ default: GameState }>('./saves/*.json', { eager: true })

function load(raw: unknown): GameState {
  const state = migrateSave(raw)
  if (!state) throw new Error('The save did not load')
  return state
}

const reload = (state: GameState) => load(JSON.parse(JSON.stringify(state)))

/** Whatever an old game had must still be there. */
const getBelongings = ({ accounts, staff, companies, stakes, office, automation, fund }: GameState) => ({
  money: Object.values(accounts).map(({ id, cash, holdings }) => ({ id, cash, holdings })),
  people: staff.map(({ id, skills, level, xp, perks, items }) => ({
    id,
    skills,
    level,
    xp,
    perks,
    items: [...items].sort(),
  })),
  companies: Object.entries(companies)
    .filter(([, { ownerId }]) => ownerId !== null)
    .map(([id, { name, revenueAnnual, factory }]) => ({
      id,
      name,
      revenueAnnual,
      loan: factory?.loan,
      lines: factory?.sites.map(({ lines }) => lines),
    })),
  stakes,
  equipment: office.owned,
  rules: automation.rules.map(({ id }) => id),
  units: fund?.units,
})

describe.each(Object.entries(SAVES).map(([path, { default: save }]) => [path, save] as const))(
  '%s',
  (_, save) => {
    it('loads with everything the player had', () => {
      expect(getBelongings(load(save))).toEqual(getBelongings(save))
    })

    it('stays the same when it is saved and loaded again', () => {
      const state = load(save)
      expect(reload(state)).toEqual(state)
    })

    it('goes on', () => {
      expect(findBrokenNumbers(runDays(load(save), 10))).toEqual([])
    })
  },
)

/** Every registry whose ids are in a save. Add new ones here. */
const getIds = (entries: readonly { id: string }[]) => entries.map(({ id }) => id)
const REGISTRIES: Record<string, readonly string[]> = {
  assets: getIds(ASSETS),
  goods: getIds(GOODS),
  sectors: getIds(SECTORS),
  regimes: getIds(REGIMES),
  events: getIds(EVENTS),
  roles: Object.keys(ROLES),
  contributions: Object.keys(CONTRIBUTIONS),
  archetypes: [...ARCHETYPES_BY_ID.keys()],
  'staff candidates': getIds(STAFF_CANDIDATES),
  perks: getIds(PERKS),
  'skill branches': [...Object.values(SKILL_TREES).flatMap(({ branches }) => getIds(branches)), ...getIds(SKILL_LINES)],
  'office tiers': getIds(OFFICE_TIERS),
  'places for teams': getIds(TEAM_PLACES),
  'wishes for chiefs': getIds(TEAM_WISHES),
  equipment: getIds(EQUIPMENT),
  'gear directions': EQUIPMENT.flatMap(({ kinds = [] }) => getIds(kinds)),
  'rule triggers': Object.keys(TRIGGERS),
  'rule sizes': Object.keys(SIZING_MODES),
  industries: getIds(INDUSTRIES),
  'site tiers': getIds(SITE_TIERS),
  regions: getIds(REGIONS),
  wishes: getIds(WISHES),
  'site upgrades': getIds(SITE_UPGRADES),
  'worker tiers': getIds(WORKER_TIERS),
  departments: getIds(DEPARTMENTS),
  'jobs in a factory': getIds(KEY_POSTS),
  'jobs in a subsidiary': getIds(MANAGEMENT_POSTS),
  mines: getIds(MINES),
  'firm stages': getIds(FIRM_STAGES),
  'firm milestones': getIds(FIRM_MILESTONES),
  'kinds of clients': getIds(CLIENT_TYPES),
  courses: getIds(COURSES),
  'decisions during events': getIds(EVENT_CHOICES),
}

const VIEWS: readonly ((state: GameState) => unknown)[] = [
  getHudView,
  getMarketRows,
  getStaffTabView,
  getTeamsView,
  getOfficeTabView,
  getAutomationTabView,
  getFactoryView,
  getGroupView,
  getMaterialsView,
  getScoutingView,
  getFundView,
  (state) => getBriefingView(state, 'firm'),
  (state) => getBriefingView(state, 'company'),
  ...WORLDS.flatMap(({ id }) => [
    (state: GameState) => getNeeds(state, id),
    (state: GameState) => getOverview(state, id),
  ]),
]

/** A save cannot tell an id that was deleted from one that never existed. */
const withoutContent = (ids: readonly string[], save: unknown = everySystem): unknown => {
  const gone = new Set(ids)
  const text = JSON.stringify(save)
  return JSON.parse(text.replace(/"([^"\\]*)"/g, (all, id) => (gone.has(id) ? `"gone-${id}"` : all)))
}

test.each(Object.entries(REGISTRIES))('a save outlives all of its %s', (_, ids) => {
  const loaded = load(withoutContent(ids))
  expect(loaded.accounts.firm.cash).toBe(everySystem.accounts.firm.cash)
  for (const state of [loaded, runDays(loaded, 5)]) {
    expect(findBrokenNumbers(state)).toEqual([])
    for (const getView of VIEWS) expect(() => getView(state)).not.toThrow()
    for (const [id, { ownerId }] of Object.entries(state.companies)) {
      if (ownerId === PLAYER_ID) expect(() => getCompanyPage(state, id)).not.toThrow()
    }
  }
})

/** The big save has a factory, so what the garage has is checked with one of its own. */
test.each(
  Object.entries({
    places: getIds(STARTUP_PLACES),
    tools: getIds(STARTUP_TOOLS),
    customers: getIds(STARTUP_CUSTOMERS),
    industries: getIds(INDUSTRIES),
  }),
)('a garage outlives all of its %s', (_, ids) => {
  const loaded = load(withoutContent(ids, garage))
  for (const state of [loaded, runDays(loaded, 5)]) {
    expect(findBrokenNumbers(state)).toEqual([])
    expect(() => getStartupView(state)).not.toThrow()
  }
})
