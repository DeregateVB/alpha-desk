import { BRIEFING_LOSS_SHARE, BRIEFING_RESTED_LEVEL, NEEDS_SHOWN } from '../data/config'
import type { Destination, WorldId } from '../data/tabs'
import type { GameState } from '../types/game'
import { getMainStaff, isTeamAccount } from './accounts'
import { getEarners } from './briefingView'
import { canServe } from './clients'
import { countWaiting } from './regulars'
import { getQuestionView } from './eventChoiceView'
import { countLines, getMainCompany } from './factory'
import { getKeyPeople } from './keyPeople'
import { hasManager } from './plants'
import { getFirstHireView, getRescueView } from './selectors'
import { canLearn } from './skillTree'
import { canDo } from './staffTasks'
import { getChief } from './teams'
import { getSubsidiaries } from './subsidiaries'
import { getTrial, isTrialOver } from './trial'
import { getHome, isOverview, isPlaceThere } from './worlds'
import { getAccountWorth } from './worth'

/** What needs the player now, for the overview and the line on every other tab. Only reads. */

export interface Need {
  id: string
  text: string
  /** Where the player can do something about it. */
  place: Destination
}

const listNames = (names: readonly string[]): string =>
  names.length > 2 ? `${names.length} people` : names.join(' and ')

/**
 * What may need the player, the most urgent first. Each says what to do, or null.
 * An entry goes away by itself once it is done. Append one for a new system.
 */
const NEEDS: readonly {
  id: string
  place: Destination
  read: (state: GameState) => string | null
}[] = [
  {
    id: 'rescue',
    place: { tab: 'overview' },
    read: (state) => (getRescueView(state).offer ? 'Your firm is out of money. A bank offers a loan.' : null),
  },
  {
    id: 'firstHire',
    place: { tab: 'overview' },
    read: (state) => (getFirstHireView(state) ? 'Nobody works for your firm. Pick who gets the desk.' : null),
  },
  {
    id: 'firmEvent',
    place: { tab: 'overview' },
    read: (state) => getQuestionView(state, 'firm')?.question ?? null,
  },
  {
    id: 'companyEvent',
    place: { tab: 'group' },
    read: (state) => getQuestionView(state, 'company')?.question ?? null,
  },
  {
    id: 'unpaid',
    place: { tab: 'market' },
    read: ({ accounts }) =>
      accounts.firm.upkeep.unpaid > 0
        ? 'Your firm cannot pay its running costs. Sell something or spend less.'
        : null,
  },
  {
    id: 'finds',
    place: { tab: 'market', page: 'gems' },
    read: ({ scouting: { finds } }) => {
      if (finds.length === 0) return null
      return finds.length === 1
        ? 'An analyst found a small company. Invest in it or decline.'
        : `Analysts found ${finds.length} small companies. Invest in them or decline.`
    },
  },
  {
    id: 'clients',
    place: { tab: 'firm', page: 'clients' },
    read: ({ clients, staff }) => {
      const count = countWaiting({ clients, staff })
      if (count === 0 || !staff.some(canServe)) return null
      return count === 1 ? 'A client waits for an answer.' : `${count} clients wait for an answer.`
    },
  },
  {
    id: 'trial',
    place: { tab: 'staff', page: 'hire' },
    read: (state) => (isTrialOver(state) ? `The trial of ${getTrial(state)?.person.name} is over. Keep them or let them go.` : null),
  },
  {
    id: 'site',
    place: { tab: 'factory', page: 'sites' },
    read: (state) =>
      getMainCompany(state)?.factory.sites.some(({ status }) => status === 'permitted')
        ? 'You have a permit for a new site. Build it when you can pay for it.'
        : null,
  },
  {
    id: 'manager',
    place: { tab: 'team', page: 'people' },
    read: (state) => {
      const main = getMainCompany(state)
      return main && !hasManager(main.factory) && countLines(main.factory) > 0
        ? 'Your factory has no manager, so nobody hires workers.'
        : null
    },
  },
  {
    id: 'losses',
    place: { tab: 'staff', page: 'team' },
    read: (state) => {
      const worst = getEarners(state).findLast(({ member }) => canDo(member, 'trade') && !isTeamAccount(member.accountId))
      if (!worst) return null
      const account = state.accounts[worst.member.accountId]
      const limit = account ? getAccountWorth(state, account) * BRIEFING_LOSS_SHARE : 0
      return worst.earned < -Math.max(0, limit)
        ? `${worst.member.name} lost money since your last briefing. Give them a smaller budget or replace them.`
        : null
    },
  },
  {
    id: 'rested',
    place: { tab: 'staff', page: 'team' },
    read: ({ staff }) => {
      const rested = staff.filter(
        ({ resting, burnout }) => resting && burnout <= BRIEFING_RESTED_LEVEL,
      )
      return rested.length > 0
        ? `${listNames(rested.map(({ name }) => name))} rested enough. Call them back to work.`
        : null
    },
  },
  {
    id: 'staff-skills',
    place: { tab: 'staff', page: 'team' },
    read: ({ staff }) => {
      const learners = getMainStaff(staff).filter(canLearn)
      return learners.length > 0
        ? `${listNames(learners.map(({ name }) => name))} can learn a new skill.`
        : null
    },
  },
  {
    id: 'team-chief',
    place: { tab: 'staff', page: 'teams' },
    read: (state) => (state.teams.list.some((team) => !getChief(state, team)) ? 'One of your extra teams has no chief, so nobody hires for it.' : null),
  },
  {
    id: 'team-offer',
    place: { tab: 'staff', page: 'teams' },
    read: ({ teams, staff }) => {
      const stars = teams.list.flatMap(({ offers, starIds }) => offers.filter(({ staffId }) => starIds.includes(staffId)))
      const name = staff.find(({ id }) => id === stars[0]?.staffId)?.name
      return name ? `${name}, a star of an extra team, thinks about a job elsewhere. You could offer a seat in your main team.` : null
    },
  },
  {
    id: 'ceo-skills',
    place: { tab: 'subsidiaries', page: 'own' },
    read: (state) => {
      const learners = getSubsidiaries(state).flatMap(({ company: { management } }) =>
        management && canLearn(management.ceo) ? [management.ceo.name] : [],
      )
      return learners.length > 0 ? `${listNames(learners)} can learn a new skill as CEO.` : null
    },
  },
  {
    id: 'factory-skills',
    place: { tab: 'team', page: 'people' },
    read: (state) => {
      const factory = getMainCompany(state)?.factory
      if (!factory) return null
      const learners = getKeyPeople(factory).filter(canLearn)
      return learners.length > 0
        ? `${listNames(learners.map(({ name }) => name))} can learn a new skill in your factory.`
        : null
    },
  },
]

/** Null while the world has no overview, because it only has one thing to do at a time. */
export function getNeeds(state: GameState, world: WorldId): Need[] | null {
  if (!isOverview(getHome(world, state))) return null
  return NEEDS.flatMap(({ id, place, read }) => {
    const text = isPlaceThere(state, world, place) ? read(state) : null
    return text ? [{ id, place, text }] : []
  }).slice(0, NEEDS_SHOWN)
}
