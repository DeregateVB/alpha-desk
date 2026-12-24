import {
  STARTUP_OFFERS,
  STARTUP_ORDER_DAYS,
  STARTUP_POOR_PAY,
  STARTUP_PRICE_SPREAD,
  STARTUP_RESULTS_KEPT,
  STARTUP_SKILL_GAIN,
  STARTUP_SKILL_LIMIT,
  STARTUP_STANDARD_SPREAD,
  TICKS_PER_DAY,
} from '../data/config'
import type { GameState, StartupOrder, StartupPerson, StartupState } from '../types/game'
import { getAccount, setAccount } from './accounts'
import { decide, type Option } from './decision'
import { growSkill } from './potential'
import { daysToSeconds } from './realTime'
import { nextUniform } from './rng'
import {
  getBeginning,
  getCustomer,
  getGoodChance,
  getOrderProfit,
  getPersonOutput,
  getPlace,
  getStartupFlow,
} from './startup'

const perDay = (perMinute: number): number => (perMinute * daysToSeconds(1)) / 60

/**
 * Once per market day: finished orders are paid, and whoever has nothing to do picks the
 * next one by themselves. The rent takes only what is there, so nobody ever owes anything.
 */
export function runStartup(state: GameState): GameState {
  const account = state.startup && getAccount(state, state.startup.accountId)
  if (state.tick % TICKS_PER_DAY !== 0 || !state.startup || !account) return state
  let startup = state.startup
  let cash = Math.max(0, account.cash - perDay(getPlace(startup).rentPerMinute))
  for (const index of startup.people.keys()) {
    const finished = finishOrder(startup, index, state.tick)
    cash += finished.profit
    startup = takeOrder(finished.startup, index, state.tick)
  }
  return setAccount({ ...state, startup }, { ...account, cash })
}

const setPerson = (startup: StartupState, index: number, person: StartupPerson): StartupState => ({
  ...startup,
  people: startup.people.with(index, person),
})

/** Everyone learns from each order, less and less. */
export const learnFromOrder = (person: StartupPerson, count = 1): StartupPerson => ({
  ...person,
  skill: growSkill(
    person,
    person.skill,
    STARTUP_SKILL_GAIN * count * (person.learning ?? 1) * Math.max(0, 1 - person.skill / STARTUP_SKILL_LIMIT),
  ),
})

function finishOrder(startup: StartupState, index: number, tick: number): { startup: StartupState; profit: number } {
  const person = startup.people[index]
  const order = person?.order
  if (!person || !order || order.isPaid || tick < order.readyTick) return { startup, profit: 0 }
  const luck = nextUniform(startup.rngState)
  const isGood = luck.value < order.chance
  const profit = getOrderProfit(startup, person, order.price * (isGood ? 1 : STARTUP_POOR_PAY))
  const word = isGood ? getPlace(startup).word * getCustomer(startup).word : 0
  const { customer, item } = order
  const result = { tick, personName: person.name, customer, item, isGood, profit }
  const done = { ...learnFromOrder(person), done: person.done + 1, order: { ...order, isPaid: true } }
  return {
    profit,
    startup: {
      ...setPerson(startup, index, done),
      rngState: luck.rngState,
      // Good work gets around. The more people know it already, the fewer are left to hear of it.
      known: startup.known + (1 - startup.known) * word,
      results: [result, ...startup.results].slice(0, STARTUP_RESULTS_KEPT),
    },
  }
}

/** A few customers ask, and the person picks whom to work for. */
function takeOrder(startup: StartupState, index: number, tick: number): StartupState {
  const person = startup.people[index]
  if (!person || (person.order && !(person.order.isPaid && tick >= person.order.nextTick))) return startup
  let { rngState } = startup
  const roll = () => {
    const next = nextUniform(rngState)
    rngState = next.rngState
    return next.value
  }
  const pick = (list: readonly string[]) => list[Math.floor(roll() * list.length)] ?? ''
  const kind = getCustomer(startup)
  const output = getPersonOutput(startup, person)
  const { busy } = getStartupFlow(startup)
  const [least, most] = STARTUP_ORDER_DAYS
  const options = Array.from({ length: STARTUP_OFFERS }, (): Option<StartupOrder> => {
    const days = least + (most - least) * roll()
    // With few customers the orders are small, and there is a pause until the next one.
    const workDays = Math.max(1, Math.round(days * busy))
    const priceLevel = kind.price * (1 + STARTUP_PRICE_SPREAD * (2 * roll() - 1))
    const standard = kind.standard + STARTUP_STANDARD_SPREAD * (2 * roll() - 1)
    const chance = getGoodChance(startup, person, standard)
    const rate = output * priceLevel
    return {
      choice: {
        customer: pick(kind.from),
        item: pick(getBeginning(startup.productId).items),
        price: Math.max(5, Math.round((rate * daysToSeconds(workDays)) / 60 / 5) * 5),
        chance,
        startTick: tick,
        readyTick: tick + workDays * TICKS_PER_DAY,
        nextTick: tick + Math.max(workDays, Math.round(days)) * TICKS_PER_DAY,
        isPaid: false,
      },
      // Orders differ in length, so what counts is what one minute of work brings.
      value: rate * (chance + (1 - chance) * STARTUP_POOR_PAY),
      scale: output,
      temptation: Math.max(0, rate - output * kind.price),
      isKnown: true,
    }
  })
  const decision = decide(rngState, options, person.skill)
  const order = decision.picked?.choice ?? options[0]?.choice ?? null
  return { ...setPerson(startup, index, { ...person, order }), rngState: decision.rngState }
}
