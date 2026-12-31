import { TICKS_PER_DAY } from '../src/data/config'
import { RECRUIT_PINS } from '../src/data/recruits'
import { ROLES } from '../src/data/roles'
import { getClientAccountId, isClientAccount, isTeamAccount } from '../src/engine/accounts'
import { getMarket } from '../src/engine/listings'
import { countSeatedStaff, getOfficeTier, getSlotUsage, getStaffSlots } from '../src/engine/office'
import { getSeats, getTeamPeople } from '../src/engine/teams'
import { getTrial } from '../src/engine/trial'
import type { DeskPosition, GameState, StaffMember } from '../src/types/game'
import { findBrokenNumbers } from './brokenNumbers'

/**
 * What must be true at every moment of every game, whatever the player does. A rule returns one
 * sentence for each thing that is wrong. Names and numbers come after a colon, so that the same
 * mistake of many games becomes one line.
 */

export interface GameRule {
  id: string
  read: (state: GameState) => string[]
}

const A_LITTLE = 0.01
/** Most things are looked at once a day, so whatever ends may be late by that much. */
const LATE = 3 * TICKS_PER_DAY

const twice = (ids: readonly string[]): string[] => ids.filter((id, i) => ids.indexOf(id) !== i)
const say = (what: string, about: readonly string[]): string[] => (about.length > 0 ? [`${what}: ${about.slice(0, 3).join(', ')}`] : [])

/** Everyone who can work for the firm or a rival, with where they are. */
function listPeople(state: GameState): { id: string; where: string }[] {
  return [
    ...state.staff.map(({ id }) => ({ id, where: 'the firm' })),
    ...state.recruits.pool.map(({ person }) => ({ id: person.id, where: 'applicants' })),
    ...state.rivals.hunters.map(({ member }) => ({ id: member.id, where: 'job hunters' })),
    ...state.rivals.list.flatMap(({ firm, name }) => firm.staff.map(({ id }) => ({ id, where: `next door (${name})` }))),
  ]
}

function checkPositions(what: string, positions: readonly DeskPosition[], staff: readonly StaffMember[], state: Pick<GameState, 'accounts'>): string[] {
  const sums = new Map<string, number>()
  for (const { accountId, assetId, shares } of positions) {
    const key = `${accountId}|${assetId}`
    sums.set(key, (sums.get(key) ?? 0) + shares)
  }
  const over = [...sums].filter(([key, shares]) => {
    const [accountId = '', assetId = ''] = key.split('|')
    const held = state.accounts[accountId]?.holdings[assetId]?.shares ?? 0
    return shares > held * (1 + 1e-6) + 1e-6
  })
  const people = new Set(staff.map(({ id }) => id))
  return [
    ...say(`${what}: traders have more shares than the account`, over.map(([key]) => key)),
    ...say(`${what}: an open trade of nobody`, positions.filter(({ traderId }) => !people.has(traderId)).map(({ traderId }) => traderId)),
    ...say(`${what}: an open trade without shares or cost`, positions.filter(({ shares, costBasis }) => !(shares > 0) || costBasis < 0).map(({ traderId, assetId }) => `${traderId} ${assetId}`)),
    ...say(`${what}: two trades of one person in one stock`, twice(positions.map((p) => `${p.traderId} ${p.accountId} ${p.assetId}`))),
  ]
}

const checkAccounts = (what: string, state: Pick<GameState, 'accounts'>, known: ReadonlySet<string>): string[] =>
  Object.values(state.accounts).flatMap(({ id, cash, holdings, upkeep, accruedDividends }) => [
    ...(cash < -A_LITTLE ? [`${what}: less than no cash: ${id} ${cash}`] : []),
    ...(upkeep.unpaid < -A_LITTLE ? [`${what}: owes less than nothing: ${id} ${upkeep.unpaid}`] : []),
    ...say(`${what}: shares of a stock that is gone`, Object.keys(holdings).filter((asset) => !known.has(asset))),
    ...say(`${what}: dividends of a stock that is gone`, Object.keys(accruedDividends).filter((asset) => !known.has(asset))),
    ...say(`${what}: a holding without shares or cost`, Object.entries(holdings).filter(([, h]) => !(h.shares > 0) || h.costBasis < 0).map(([asset]) => asset)),
  ])

const checkStaff = (what: string, staff: readonly StaffMember[]): string[] => {
  const ids = new Set(staff.map(({ id }) => id))
  const bad = (text: string, test: (m: StaffMember) => boolean) => say(`${what}: ${text}`, staff.filter(test).map(({ id }) => id))
  return [
    ...say(`${what}: somebody is there twice`, twice(staff.map(({ id }) => id))),
    ...bad('morale outside 0 to 1', ({ morale }) => morale < 0 || morale > 1),
    ...bad('burnout outside 0 to 1', ({ burnout }) => burnout < 0 || burnout > 1),
    ...bad('a level that is no level', ({ level }) => level < 1 || !Number.isInteger(level)),
    ...bad('less than no experience', ({ xp }) => xp < 0),
    ...bad('no wage', ({ salaryPerMinute }) => !(salaryPerMinute > 0)),
    ...bad('a skill below 0', ({ skills }) => Object.values(skills).some((skill) => skill < 0)),
    ...bad('teaches somebody who is gone', ({ studentId }) => studentId !== null && !ids.has(studentId)),
    ...bad('a course for another job', ({ study, role, otherJob }) => study !== undefined && ![role, ...(otherJob ? [otherJob.role] : [])].some((job) => ROLES[job].skills.includes(study.skill))),
    ...bad('the same perk twice', ({ perks }) => twice(perks).length > 0),
    ...bad('the same item twice', ({ items }) => twice(items).length > 0),
    ...bad('more good trades than trades', ({ record }) => record.goodTrades > record.closedTrades),
  ]
}

export const GAME_RULES: readonly GameRule[] = [
  { id: 'numbers', read: (state) => say('a broken number', findBrokenNumbers(state)) },
  {
    id: 'accounts',
    read: (state) => {
      const known = new Set(getMarket(state).byId.keys())
      const { jobs } = state.clients
      const wanted = new Set(['firm', ...(state.fund ? ['fund'] : []), ...jobs.map(({ id }) => getClientAccountId(id)), ...state.teams.list.map(({ accountId }) => accountId)])
      const here = Object.keys(state.accounts).filter((id) => id === 'fund' || isClientAccount(id) || isTeamAccount(id))
      return [
        ...checkAccounts('firm', state, known),
        ...state.rivals.list.flatMap(({ firm }) => checkAccounts('rival', firm, known)),
        ...say('an account of nobody', here.filter((id) => !wanted.has(id))),
        ...say('an account is missing', [...wanted].filter((id) => !state.accounts[id])),
      ]
    },
  },
  {
    id: 'positions',
    read: (state) => [
      ...checkPositions('firm', state.desk.positions, state.staff, state),
      ...state.rivals.list.flatMap(({ firm }) => checkPositions('rival', firm.desk.positions, firm.staff, firm)),
    ],
  },
  {
    id: 'shares',
    read: (state) => {
      const held = new Map<string, number>()
      for (const { accounts } of [state, ...state.rivals.list.map(({ firm }) => firm)]) {
        for (const account of Object.values(accounts)) {
          for (const [id, { shares }] of Object.entries(account.holdings)) held.set(id, (held.get(id) ?? 0) + shares)
        }
      }
      return say('more shares than there are', getMarket(state).stocks.filter(({ id, company }) => (held.get(id) ?? 0) > company.sharesOutstanding).map(({ id }) => id))
    },
  },
  {
    id: 'people',
    read: (state) => {
      const people = listPeople(state)
      const where = new Map<string, string[]>()
      for (const person of people) where.set(person.id, [...(where.get(person.id) ?? []), person.where])
      return [
        ...[...where].filter(([, places]) => places.length > 1).map(([id, places]) => `in two places, ${places.join(' and ')}: ${id}`),
        ...checkStaff('firm', state.staff),
        ...state.rivals.list.flatMap(({ firm }) => checkStaff('rival', firm.staff)),
      ]
    },
  },
  {
    id: 'jobs',
    read: (state) => {
      const members = new Map(state.staff.map((member) => [member.id, member]))
      const { jobs } = state.clients
      const loaned = new Set(jobs.map(({ staffId }) => staffId))
      return [
        ...say('one trader for two clients', twice(jobs.map(({ staffId }) => staffId))),
        ...say('a client whose trader is not there', jobs.filter(({ staffId, accountId }) => members.get(staffId)?.accountId !== accountId).map(({ staffId }) => staffId)),
        ...say('works for an account that is gone', state.staff.filter(({ accountId }) => !state.accounts[accountId]).map(({ id, accountId }) => `${id} ${accountId}`)),
        ...say('with a client without a job there', state.staff.filter(({ id, accountId }) => isClientAccount(accountId) && !loaned.has(id)).map(({ id }) => id)),
        ...say('more pinned people than allowed', state.recruits.pool.filter(({ isPinned }) => isPinned).length > RECRUIT_PINS.best ? ['recruits'] : []),
        ...say('more people than seats in a team', state.teams.list.filter((team) => getTeamPeople(state, team).length > getSeats(team)).map(({ accountId }) => accountId)),
        ...say('two chiefs in one team', state.teams.list.filter((team) => getTeamPeople(state, team).filter(({ role }) => role === 'deskLeader').length > 1).map(({ accountId }) => accountId)),
      ]
    },
  },
  {
    id: 'office',
    read: (state) => {
      const slots = getSlotUsage(state)
      const seated = countSeatedStaff(state)
      const ids = new Set(state.staff.map(({ id }) => id))
      const pairs = state.office.seats.flatMap((pair) => pair.ids)
      const owned = new Set(state.office.owned.map(({ itemId }) => itemId))
      return [
        ...(seated > getStaffSlots(state) ? [`more people than seats: ${seated} of ${getStaffSlots(state)} in ${getOfficeTier(state).id}`] : []),
        ...(slots.used > slots.total ? [`more gear than room: ${slots.used} of ${slots.total}`] : []),
        ...say('two seats for one person', twice(pairs)),
        ...say('a seat for somebody who is gone', pairs.filter((id) => !ids.has(id))),
        ...say('a desk for somebody who is gone', Object.keys(state.rooms.desks).filter((id) => !ids.has(id))),
        ...say('gear in use that nobody owns', state.office.installedIds.filter((id) => !owned.has(id))),
      ]
    },
  },
  {
    id: 'endings',
    read: (state) => {
      const { tick } = state
      const late = (what: string, ends: readonly { name: string; at: number }[], grace = LATE) =>
        say(`${what} never ends`, ends.filter(({ at }) => at + grace < tick).map(({ name, at }) => `${name} ${Math.round((tick - at) / TICKS_PER_DAY)} days late`))
      const trial = getTrial(state)
      return [
        ...late('a client job', state.clients.jobs.map(({ staffId, endsTick }) => ({ name: staffId, at: endsTick }))),
        ...late('a client offer', state.clients.offers.map(({ id, leavesTick }) => ({ name: String(id), at: leavesTick }))),
        ...late('a goal in life', Object.entries(state.lifeGoals.people).flatMap(([name, { goal }]) => (goal ? [{ name, at: goal.endsTick }] : []))),
        ...late('a trial', trial ? [{ name: trial.person.id, at: trial.endsTick }] : [], 120 * TICKS_PER_DAY),
        ...late('a course', state.staff.flatMap(({ id, study }) => (study ? [{ name: id, at: study.endsTick }] : []))),
        ...late('a deal', state.deals.held.map(({ name, untilTick }) => ({ name, at: untilTick })), 60 * TICKS_PER_DAY),
        ...late('a talk about a deal', state.deals.talks.map(({ name, endsTick }) => ({ name, at: endsTick }))),
        ...late('a merger', state.mergers.map(({ buyerId, closesTick }) => ({ name: buyerId, at: closesTick }))),
        ...late('a find', state.scouting.finds.map(({ companyId, endTick }) => ({ name: companyId, at: endTick }))),
        ...late('an applicant', state.recruits.pool.map(({ person, leavesTick }) => ({ name: person.id, at: leavesTick }))),
        ...late('a job hunter', state.rivals.hunters.map(({ member, untilTick }) => ({ name: member.id, at: untilTick }))),
        ...late('an offer to somebody in a team', state.teams.list.flatMap(({ offers }) => offers.map(({ staffId, untilTick }) => ({ name: staffId, at: untilTick })))),
        ...late('a test of a rule', state.engineering.tests.map(({ ruleId, endsTick }) => ({ name: ruleId, at: endsTick }))),
        ...late('an order on hold', state.engineering.held.map(({ ruleId, untilTick }) => ({ name: ruleId, at: untilTick }))),
        ...late('a stop', state.risk.stops.map(({ assetId, endsTick }) => ({ name: assetId, at: endsTick }))),
        ...late('an event', state.events.active.map(({ eventId, endTick }) => ({ name: eventId, at: endTick }))),
        ...late('a judged call', state.staffReports.waiting.map(({ personId, endsTick }) => ({ name: personId, at: endsTick }))),
        ...late('the ranking', state.teams.list.length > 0 && state.ranking.endsTick > 0 ? [{ name: 'teams', at: state.ranking.endsTick }] : []),
      ]
    },
  },
  {
    id: 'left behind',
    read: (state) => {
      const known = new Set(listPeople(state).map(({ id }) => id))
      const gone = (what: string, ids: readonly string[]) => say(`${what} of somebody who is gone`, ids.filter((id) => !known.has(id)))
      return [
        ...gone('goals', Object.keys(state.lifeGoals.people)),
        ...gone('memories', Object.keys(state.memories)),
        ...gone('mistakes', Object.keys(state.mistakes)),
        ...gone('focus', Object.keys(state.focus.plans)),
        ...gone('attention', Object.keys(state.attention.people)),
        ...gone('proof', Object.keys(state.proof)),
        ...gone('thoughts', [...Object.keys(state.desk.looks), ...Object.keys(state.desk.sideLooks ?? {})]),
        ...gone('runs', Object.keys(state.desk.runs)),
        ...gone('sold stocks', Object.keys(state.desk.sold)),
        ...gone('inquiries', Object.keys(state.inquiries.work)),
        ...gone('searches', Object.keys(state.scouting.searches)),
        ...gone('programs', Object.keys(state.engineering.programs)),
        ...gone('influence', state.influence.flatMap(({ fromId, toId }) => [fromId, toId])),
        ...gone('backing', Object.values(state.backing.desks).flatMap(({ traders }) => Object.keys(traders))),
        ...gone('offers', state.teams.list.flatMap(({ offers }) => offers.map(({ staffId }) => staffId))),
        ...gone('the plan of a regular client', state.clients.known.flatMap(({ plan }) => plan.staffId ?? [])),
      ]
    },
  },
]

/** The game tidies these up once a day, and not in the moment when somebody leaves. */
const CLEANED_LATER: ReadonlySet<string> = new Set(['office', 'left behind'])

/** Everything that is wrong now, with the rule that says so. */
export const readRules = (state: GameState, isRightAfter = false): string[] =>
  GAME_RULES.filter(({ id }) => !isRightAfter || !CLEANED_LATER.has(id)).flatMap(({ id, read }) => read(state).map((text) => `[${id}] ${text}`))
