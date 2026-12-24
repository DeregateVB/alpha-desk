import { STARTUP_PLACES } from '../data/startup'
import type { FactorySite, GameState, StartupState } from '../types/game'
import { getAccount } from './accounts'
import { getMainCompany } from './factory'
import type { RoadStep } from './road'
import { getDeposit, getNextPlace, getStartupIndustry, getTools } from './startup'

/** From an empty garage to the first goods of the first hall. After that the player is free. */

const inStartup = (state: GameState, check: (startup: StartupState) => boolean): boolean =>
  state.startup !== null && check(state.startup)

const hasSite = (state: GameState, check: (site: FactorySite) => boolean): boolean =>
  getMainCompany(state)?.factory.sites.some(check) ?? false

/** How much of a sum the garage or the workshop has saved. */
const getSaved = (getSum: (startup: StartupState) => number | null) => (state: GameState): number | null => {
  const sum = state.startup && getSum(state.startup)
  const cash = state.startup && getAccount(state, state.startup.accountId)?.cash
  return sum ? Math.min(1, (cash ?? 0) / sum) : null
}

export const COMPANY_ROAD: readonly RoadStep[] = [
  {
    id: 'start',
    title: 'Start a company at home',
    why: 'Pick what you want to make and someone who helps you. You can always start again with something else.',
    place: { tab: 'factory' },
    isDone: ({ startup }) => startup !== null,
  },
  {
    id: 'first-order',
    title: 'Finish the first order',
    why: 'Your helper finds the work and does it alone. You see it under "At work".',
    place: { tab: 'factory' },
    isDone: (state) => inStartup(state, ({ people }) => people.some(({ done }) => done > 0)),
  },
  {
    id: 'first-tool',
    title: 'Buy something for the workbench',
    why: 'Your people work with it from then on. The line at the top says what holds you back: too little work done, or too few customers.',
    place: { tab: 'factory' },
    isDone: (state) => inStartup(state, ({ toolIds }) => toolIds.length > 0),
  },
  {
    id: 'team',
    title: 'Make room for a second person',
    why: 'Two people finish more orders than one. It pays off once more customers want something than one person can make.',
    place: { tab: 'factory' },
    isDone: (state) => inStartup(state, ({ people }) => people.length > 1),
  },
  {
    id: 'workshop',
    title: 'Rent a workshop',
    why: 'There is room for more people and real machines. You need not do anything else before, but tools and people get you there sooner.',
    place: { tab: 'factory' },
    isDone: (state) => inStartup(state, (startup) => getNextPlace(startup) === null),
    getProgress: getSaved((startup) => getNextPlace(startup)?.cost ?? null),
  },
  {
    id: 'machine',
    title: 'Buy a machine for the workshop',
    why: 'It did not fit into the garage. The rent is due whether you are busy or not, so make more of the space.',
    place: { tab: 'factory' },
    isDone: (state) =>
      inStartup(state, (startup) => getTools(startup).some(({ placeId }) => placeId !== STARTUP_PLACES[0].id)),
  },
  {
    id: 'first-hall',
    title: 'Save for your first hall',
    why: 'Once the bank sees that you can save, it lends you the money for a factory. Your people, your name and your savings come along.',
    place: { tab: 'factory' },
    isDone: (state) => getMainCompany(state) !== null,
    getProgress: getSaved((startup) => getDeposit(getStartupIndustry(startup))),
  },
  {
    id: 'permit',
    title: 'Get a permit for a hall',
    why: 'It says how large the hall may get. A small one is enough for a start, and more can follow at any time.',
    place: { tab: 'factory' },
    isDone: (state) => hasSite(state, () => true),
  },
  {
    id: 'build',
    title: 'Build the first part of the hall',
    why: 'You build it bit by bit, and each part can be used as soon as it stands. Empty space only costs money.',
    place: { tab: 'factory' },
    isDone: (state) => hasSite(state, ({ status }) => status === 'building' || status === 'open'),
  },
  {
    id: 'line',
    title: 'Set up a production line',
    why: 'It makes your goods. Customers from close by hear of each new one.',
    place: { tab: 'factory' },
    isDone: (state) => hasSite(state, ({ lines, building }) => lines + building.length > 0),
  },
  {
    id: 'manager',
    title: 'Hire a plant manager',
    why: 'They hire the workers and run the lines, so you never have to. Your best helper from the workshop may want the job.',
    place: { tab: 'team' },
    isDone: (state) => hasSite(state, ({ team }) => team.manager !== null),
  },
  {
    id: 'first-sales',
    title: 'Sell the first goods from your hall',
    why: 'The manager hires workers now, and then the lines start. From here on the way is yours.',
    place: { tab: 'factory' },
    isDone: (state) => hasWorkers(state) && hasSite(state, ({ lines }) => lines > 0),
  },
]

function hasWorkers(state: GameState): boolean {
  const main = getMainCompany(state)
  return main !== null && Object.values(main.company.workers ?? {}).some((count) => count > 0)
}
