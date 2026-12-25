import { DAYS_PER_YEAR, LOGISTICS_FIRM_FEE, TICKS_PER_DAY, TICKS_PER_YEAR, TRUCK_PRICE } from '../src/data/config'
import { ROLES } from '../src/data/roles'
import type { GameState, JournalKind, OfficeTier, StaffMember } from '../src/types/game'
import { getPlainProfit } from '../src/engine/company'
import { countAllLines, countLines, getMainCompany, getPlannedArea } from '../src/engine/factory'
import { getFactoryView } from '../src/engine/factoryView'
import { FIRM_STAGES } from '../src/data/firmStages'
import { hasStage } from '../src/engine/firmPath'
import { getFundWorth, getUnitPrice } from '../src/engine/fund'
import { getStockGaps } from '../src/engine/founding'
import { getMarket } from '../src/engine/listings'
import { getOfficeTier } from '../src/engine/office'
import { getRescueDebt } from '../src/engine/rescue'
import { count, dollars, percent, playMinutes, years } from './format'
import { mean } from './statistics'
import type { Measure } from './types'
import { getAccount } from '../src/engine/accounts'
import { getVisitSaving } from '../src/engine/groupVisits'
import { getPair, getSeatResearch, getSeatXp } from '../src/engine/seating'
import { isWorldNews } from '../src/engine/journal'
import { canDo } from '../src/engine/staffTasks'
import { getPersonModifiers } from '../src/engine/person'
import { getSkillLimit } from '../src/engine/potential'
import { getSaleValue, getSubsidiaries } from '../src/engine/subsidiaries'
import { getNextPlace } from '../src/engine/startup'
import { getAccountWorth } from '../src/engine/worth'

/** What can be measured. Add one here, then list it in a scenario. */

/** Everything the trading firm has, less what it owes, the rescue loan included. */
export const getWorth = (state: GameState): number =>
  getAccountWorth(state, state.accounts.firm) - getRescueDebt(state)

const yearsSince = (start: GameState, state: GameState): number =>
  (state.tick - start.tick) / TICKS_PER_YEAR

const priceOf = (state: GameState, id: string): number => state.assets[id]?.price ?? 0

/** New price by old price of every stock that was there both times. */
const getPriceRatios = (before: GameState, state: GameState): number[] =>
  getMarket(state).stocks.flatMap(({ id }) => {
    const [old, now] = [priceOf(before, id), priceOf(state, id)]
    return old > 0 && now > 0 ? [now / old] : []
  })

export const worth: Measure = {
  id: 'worth',
  label: 'Worth at the end',
  format: dollars,
  start: () => ({ read: getWorth }),
}

/** Also works for a game in AFK mode, where no year ever passes. */
export const gain: Measure = {
  id: 'gain',
  label: 'Gain of the firm',
  format: dollars,
  start: (start) => ({ read: (state) => getWorth(state) - getWorth(start) }),
}

export const companyGain: Measure = {
  id: 'companyGain',
  label: 'Gain of the own company',
  format: dollars,
  start: (start) => {
    const read = (state: GameState) => {
      const view = getFactoryView(state)
      return view && view.cash - view.loan
    }
    const before = read(start) ?? 0
    return {
      read: (state) => {
        const now = read(state)
        return now === null ? null : now - before
      },
    }
  },
}

export const gainPerYear: Measure = {
  id: 'gainPerYear',
  label: 'Gain per year',
  format: dollars,
  start: (start) => ({
    read: (state) => (getWorth(state) - getWorth(start)) / yearsSince(start, state),
  }),
}

/** Of the money at the start, without compounding. */
export const returnPerYear: Measure = {
  id: 'returnPerYear',
  label: 'Return per year',
  format: percent,
  start: (start) => ({
    read: (state) => (getWorth(state) / getWorth(start) - 1) / yearsSince(start, state),
  }),
}

/** Deepest fall from an earlier high. */
export const worstFall: Measure = {
  id: 'worstFall',
  label: 'Worst fall',
  format: percent,
  start: (start) => {
    let high = getWorth(start)
    let worst = 0
    return {
      watch: (state) => {
        const now = getWorth(state)
        high = Math.max(high, now)
        worst = Math.max(worst, 1 - now / high)
      },
      read: () => worst,
    }
  },
}

export const wagesPerYear: Measure = {
  id: 'wagesPerYear',
  label: 'Wages per year',
  format: dollars,
  start: (start) => ({
    read: (state) =>
      state.staff.reduce((sum, { record }) => sum + record.salary, 0) / yearsSince(start, state),
  }),
}

export const teamSize: Measure = {
  id: 'teamSize',
  label: 'Team',
  format: count,
  start: () => ({ read: (state) => state.staff.length }),
}

/** Share of days on which wages or rent could not be paid. */
export const daysInDebt: Measure = {
  id: 'daysInDebt',
  label: 'Days in debt',
  format: percent,
  start: () => {
    let days = 0
    let inDebt = 0
    return {
      watch: (state) => {
        days++
        if (state.accounts.firm.upkeep.unpaid > 0) inDebt++
      },
      read: () => (days > 0 ? inDebt / days : null),
    }
  },
}

/** What is left of the rescue loan. */
export const loanLeft: Measure = {
  id: 'loanLeft',
  label: 'Loan left',
  format: dollars,
  start: () => ({ read: getRescueDebt }),
}

/** Money of investors in the hedge fund. 0 once it has closed. */
export const fundSize: Measure = {
  id: 'fundSize',
  label: 'Fund at the end',
  format: dollars,
  start: () => ({ read: getFundWorth }),
}

/** What the firm earned with the fund. Remembers it when the fund closes. */
export const fundFees: Measure = {
  id: 'fundFees',
  label: 'Fees per year',
  format: dollars,
  start: (start) => {
    let paid = 0
    return {
      watch: (state) => {
        paid = state.fund?.feesPaid ?? paid
      },
      read: (state) => paid / yearsSince(start, state),
    }
  },
}

/** Of investors, after fees and wages. Up to the last day of a fund that closed. */
export const fundReturn: Measure = {
  id: 'fundReturn',
  label: 'Fund return per year',
  format: percent,
  start: () => {
    let result: number | null = null
    return {
      watch: (state) => {
        const age = state.fund ? (state.tick - state.fund.openedTick) / TICKS_PER_YEAR : 0
        if (age > 0) result = (getUnitPrice(state) - 1) / age
      },
      read: () => result,
    }
  },
}

/** Counts a kind of moment. The journal forgets old ones, so it reads along. */
const countMoments = (id: string, label: string, kind: JournalKind): Measure => ({
  id,
  label,
  format: count,
  start: (start) => {
    let lastTick = start.tick
    let total = 0
    return {
      watch: (state) => {
        for (const entry of state.journal) {
          if (entry.tick > lastTick && entry.kind === kind) total++
        }
        lastTick = state.tick
      },
      read: (state) => total / yearsSince(start, state),
    }
  },
})

/** The notes about the own firm, not the news of the world. Whether the player has something to look at. */
export const newsPerMinute: Measure = {
  id: 'newsPerMinute',
  label: 'New things per minute',
  format: (value) => value.toFixed(1),
  start: (start) => {
    let lastTick = start.tick
    let total = 0
    return {
      watch: (state) => {
        total += state.journal.filter(({ tick, kind }) => tick > lastTick && !isWorldNews(kind)).length
        lastTick = state.tick
      },
      read: (state) => total / ((state.tick - start.tick) / TICKS_PER_DAY / 60),
    }
  },
}

/** The longest time in which the firm had nothing new. */
export const quietMinutes: Measure = {
  id: 'quietMinutes',
  label: 'Longest time without',
  format: (value) => `${value.toFixed(1)} min`,
  start: (start) => {
    let [seen, last, longest] = [start.tick, start.tick, 0]
    return {
      watch: (state) => {
        if (state.journal.some(({ tick, kind }) => tick > seen && !isWorldNews(kind))) last = state.tick
        seen = state.tick
        longest = Math.max(longest, state.tick - last)
      },
      read: () => longest / TICKS_PER_DAY / 60,
    }
  },
}

export const eventsPerYear = countMoments('eventsPerYear', 'Events per year', 'eventStarted')
export const talentsFound = countMoments('talentsFound', 'Talents found per year', 'talentFound')
export const burnoutsPerYear = countMoments('burnoutsPerYear', 'Burnouts per year', 'burnedOut')

/** How far the typical stock is from its long-run price, averaged over the game. */
export const priceLevel: Measure = {
  id: 'priceLevel',
  label: 'Stocks against long-run price',
  format: percent,
  start: () => {
    const levels: number[] = []
    return {
      watch: (state) =>
        levels.push(mean(getMarket(state).stocks.map((def) => Math.log(priceOf(state, def.id) / def.basePrice)))),
      read: () => (levels.length > 0 ? Math.exp(mean(levels)) - 1 : null),
    }
  },
}

/** Yearly swings of the average stock. */
export const stockSwings: Measure = {
  id: 'stockSwings',
  label: 'Yearly swings of a stock',
  format: percent,
  start: (start) => {
    let last = start
    const squares: number[] = []
    return {
      watch: (state) => {
        for (const ratio of getPriceRatios(last, state)) squares.push(Math.log(ratio) ** 2)
        last = state
      },
      read: () => (squares.length > 0 ? Math.sqrt(mean(squares) * DAYS_PER_YEAR) : null),
    }
  },
}

/** Largest move of any stock on a single day, up or down. */
export const biggestMove: Measure = {
  id: 'biggestMove',
  label: 'Biggest move in a day',
  format: percent,
  start: (start) => {
    let last = start
    let biggest = 0
    return {
      watch: (state) => {
        for (const ratio of getPriceRatios(last, state)) {
          biggest = Math.max(biggest, Math.abs(ratio - 1))
        }
        last = state
      },
      read: () => biggest,
    }
  },
}

/** When the firm moved into an office. */
const reach = (id: string, label: string, isThere: (state: GameState) => boolean): Measure => ({
  id: `reach-${id}`,
  label,
  format: years,
  start: (start) => {
    let reached: number | null = null
    return {
      watch: (state) => {
        if (reached === null && isThere(state)) reached = yearsSince(start, state)
      },
      read: () => reached,
    }
  },
})

export const reachOffice = (tier: OfficeTier): Measure =>
  reach(tier.id, tier.name, (state) => getOfficeTier(state).id === tier.id)

export const reachStage = (stageId: string): Measure =>
  reach(stageId, FIRM_STAGES.find(({ id }) => id === stageId)?.name ?? stageId, (state) =>
    hasStage(state, stageId),
  )

/** In real time, how long the first steps of the own company take. */
export const minutesToWorkshop: Measure = {
  ...reach('workshop', 'Rented workshop after', ({ startup }) => startup === null || getNextPlace(startup) === null),
  format: playMinutes,
}
export const minutesToHall: Measure = {
  ...reach('hall', 'First hall after', (state) => getMainCompany(state) !== null),
  format: playMinutes,
}

/** In real time, from the first day of the game. */
export const minutesToLines = (lines: number): Measure => ({
  ...reach(`lines-${lines}`, `${lines} lines after`, (state) => {
    const main = getMainCompany(state)
    return main !== null && countLines(main.factory) >= lines
  }),
  format: playMinutes,
})
export const minutesToSecondPlant: Measure = {
  ...reach('second-plant', 'Second plant after', (state) => (getMainCompany(state)?.factory.sites.length ?? 0) > 1),
  format: playMinutes,
}
export const minutesToListing: Measure = {
  ...reach('listing', 'Goes public after', (state) => {
    const main = getMainCompany(state)
    return main !== null && getMarket(state).byId.has(main.id)
  }),
  format: playMinutes,
}

/** The longest time in which the factory got nothing new: no line, no building and no permit. */
export const longestWait: Measure = {
  id: 'longestWait',
  label: 'Longest time without anything new',
  format: playMinutes,
  start: () => {
    let last = ''
    let since: number | null = null
    let longest = 0
    return {
      watch: (state) => {
        const main = getMainCompany(state)
        if (!main) return
        const now = main.factory.sites.map((site) => `${site.status}${countAllLines(site)}/${getPlannedArea(site)}`).join()
        if (now !== last || since === null) since = state.tick
        last = now
        longest = Math.max(longest, (state.tick - since) / TICKS_PER_YEAR)
      },
      read: () => longest,
    }
  },
}

export const factoryProfit: Measure = {
  id: 'factoryProfit',
  label: 'Profit of the own company per year',
  format: dollars,
  start: () => ({ read: (state) => getFactoryView(state)?.profitAnnual ?? null }),
}

/** Finished orders of today. */
const getNewOrders = (state: GameState) =>
  (getMainCompany(state)?.factory.bigOrders.done ?? []).filter(({ tick }) => tick === state.tick)

/** Compared with the ordinary profit of the same days, so that size does not matter. */
export const orderProfitShare: Measure = {
  id: 'orderProfitShare',
  label: 'Big orders, compared with the usual profit',
  format: percent,
  start: () => {
    let orders = 0
    let usual = 0
    return {
      watch: (state) => {
        const main = getMainCompany(state)
        if (!main) return
        orders += getNewOrders(state).reduce((sum, { profit }) => sum + profit, 0)
        usual += getPlainProfit(state, main.company) / DAYS_PER_YEAR
      },
      read: () => (usual > 0 ? orders / usual : null),
    }
  },
}

/** What heads of production save the whole group, compared with the profit of the own company. */
export const visitSavings: Measure = {
  id: 'visitSavings',
  label: 'Saved by cost tricks, compared with the profit',
  format: percent,
  start: () => {
    let saved = 0
    let usual = 0
    return {
      watch: (state) => {
        const main = getMainCompany(state)
        if (!main) return
        for (const { company } of [main, ...getSubsidiaries(state)]) saved += getVisitSaving(company)
        usual += getPlainProfit(state, main.company)
      },
      read: () => (usual > 0 ? saved / usual : null),
    }
  },
}

/** An average over all days and everyone in the office, of what a neighbour adds. */
const averageAtDesks = (id: string, label: string, read: (state: GameState, member: StaffMember) => number): Measure => ({
  id,
  label,
  format: percent,
  start: () => {
    const days: number[] = []
    return {
      watch: (state) => {
        days.push(mean(state.staff.map((member) => read(state, member))))
      },
      read: () => mean(days),
    }
  },
})

export const seatLessons = averageAtDesks('seatLessons', 'Faster learning beside colleagues', (state, member) => getSeatXp(state, member) - 1)

export const seatResearch = averageAtDesks('seatResearch', 'More help from the analyst next door', (state, { id }) => {
  const other = getPair(state, id)?.ids.find((neighbour) => neighbour !== id)
  const analyst = state.staff.find((member) => member.id === other && canDo(member, 'advise'))
  return analyst && state.staff.some((member) => member.id === id && canDo(member, 'trade'))
    ? getSeatResearch(state, analyst.id, id) - 1
    : 0
})

export const ordersInTime: Measure = {
  id: 'ordersInTime',
  label: 'Big orders ready in time',
  format: percent,
  start: () => {
    let all = 0
    let inTime = 0
    return {
      watch: (state) => {
        for (const { isInTime } of getNewOrders(state)) {
          all += 1
          if (isInTime) inTime += 1
        }
      },
      read: () => (all > 0 ? inTime / all : null),
    }
  },
}

export const brandLevel: Measure = {
  id: 'brandLevel',
  label: 'Its brand',
  format: (value) => value.toFixed(0),
  start: () => ({ read: (state) => getFactoryView(state)?.brand.level ?? null }),
}

export const factoryCash: Measure = {
  id: 'factoryCash',
  label: 'Its cash less its loan',
  format: dollars,
  start: () => ({
    read: (state) => {
      const view = getFactoryView(state)
      return view && view.cash - view.loan
    },
  }),
}

export const factoryLines: Measure = {
  id: 'factoryLines',
  label: 'Lines',
  format: count,
  start: () => ({ read: (state) => getFactoryView(state)?.lineCount ?? null }),
}

/** Null when investors never wanted it. */
export const yearsToListing: Measure = {
  id: 'yearsToListing',
  label: 'Years until it can go public',
  format: (value) => value.toFixed(1),
  start: (start) => {
    let reached: number | null = null
    return {
      watch: (state) => {
        const stock = getFactoryView(state)?.stock
        if (reached === null && stock && (stock.isListed || stock.options.length > 0)) {
          reached = yearsSince(start, state)
        }
      },
      read: () => reached,
    }
  },
}

/** What a buyer might pay for each dollar of profit. */
const YEARS_OF_PROFIT = 5

/** Counts growth too, which costs money first and pays later. */
export const factoryWorth: Measure = {
  id: 'factoryWorth',
  label: 'Worth of the company',
  format: dollars,
  start: () => ({
    read: (state) => {
      const main = getMainCompany(state)
      if (!main) return null
      const cash = state.accounts[main.id]?.cash ?? 0
      return cash - main.factory.loan + YEARS_OF_PROFIT * getPlainProfit(state, main.company)
    },
  }),
}

/** Counts the parts of unknown companies that the firm bought. */
export const stakesBought: Measure = {
  id: 'stakesBought',
  label: 'Stakes bought',
  format: count,
  start: () => {
    const bought = new Set<string>()
    return {
      watch: ({ stakes }) => {
        for (const { companyId, boughtTick } of stakes) bought.add(`${companyId}@${boughtTick}`)
      },
      read: () => bought.size,
    }
  },
}

/** For an owner who keeps them: what they brought so far, and will bring in the next years. */
export const groupResult: Measure = {
  id: 'groupResult',
  label: 'Brought in, and in the next years',
  format: dollars,
  start: () => {
    let brought = 0
    return {
      watch: (state) => {
        brought += getGroupIncome(state) / DAYS_PER_YEAR
      },
      read: (state) => brought + YEARS_OF_PROFIT * getGroupIncome(state),
    }
  },
}

const getGroupIncome = (state: GameState): number => {
  const { profit = 0, supply = 0 } = getMainCompany(state)?.company.groupIncome ?? {}
  return profit + supply
}

export const groupProfit: Measure = {
  id: 'groupProfit',
  label: 'Profit and savings per year at the end',
  format: dollars,
  start: () => ({ read: getGroupIncome }),
}

/** Adds up what the own company pays for new subsidiaries. */
function watchSpending(first: GameState) {
  let spent = 0
  let before = first
  const getCash = (state: GameState) =>
    getAccount(state, getMainCompany(state)?.id ?? '')?.cash ?? 0
  return {
    watch: (state: GameState) => {
      if (getSubsidiaries(state).length > getSubsidiaries(before).length) {
        spent += getCash(before) - getCash(state)
      }
      before = state
    },
    read: () => spent,
  }
}

/** What subsidiaries bring per year for each dollar that was paid for them. */
export const takeoverReturn: Measure = {
  id: 'takeoverReturn',
  label: 'Per year for each dollar paid',
  format: percent,
  start: (first) => {
    const spending = watchSpending(first)
    return {
      watch: spending.watch,
      read: (state) => (spending.read() > 0 ? getGroupIncome(state) / spending.read() : null),
    }
  },
}

/** Subsidiaries and contracts together, at today's prices. */
const getFullIncome = (state: GameState): number =>
  Object.values(getMainCompany(state)?.company.groupIncome ?? {}).reduce((sum, part) => sum + part, 0)

export const materialsResult: Measure = {
  id: 'materialsResult',
  label: 'Gain, with a sale at the end and less what was paid',
  format: dollars,
  start: (first) => {
    const spending = watchSpending(first)
    let brought = 0
    return {
      watch: (state) => {
        spending.watch(state)
        brought += getFullIncome(state) / DAYS_PER_YEAR
      },
      read: (state) =>
        getSubsidiaries(state).reduce((sum, { company }) => sum + getSaleValue(state, company), brought) -
        spending.read(),
    }
  },
}

export const materialsLow: Measure = {
  id: 'materialsLow',
  label: 'Worst day, per year',
  format: dollars,
  start: () => {
    let low = Infinity
    return {
      watch: (state) => {
        if (getMainCompany(state)?.company.groupIncome) low = Math.min(low, getFullIncome(state))
      },
      read: () => (Number.isFinite(low) ? low : null),
    }
  },
}

/**
 * Everything that has to do with shipping, over the whole game: what it costs, trucks and
 * the fee for a firm of its own, and what such a firm brings, with a sale at the end.
 */
export const shippingResult: Measure = {
  id: 'shippingResult',
  label: 'Shipping in total',
  format: dollars,
  start: (first) => {
    const getTrucks = (state: GameState) => getMainCompany(state)?.factory.fleet.trucks ?? 0
    let trucks = 0
    let firms = getSubsidiaries(first).length
    let total = 0
    return {
      watch: (state) => {
        total += (getFullIncome(state) - (getFactoryView(state)?.freight.costAnnual ?? 0)) / DAYS_PER_YEAR
        total -= Math.max(0, getTrucks(state) - trucks) * TRUCK_PRICE
        trucks = getTrucks(state)
        if (getSubsidiaries(state).length > firms) total -= LOGISTICS_FIRM_FEE
        firms = getSubsidiaries(state).length
      },
      read: (state) =>
        getSubsidiaries(state).reduce((sum, { company }) => sum + getSaleValue(state, company), total),
    }
  },
}

export const clientsServed: Measure = {
  id: 'clientsServed',
  label: 'Happy clients',
  format: count,
  start: () => ({ read: ({ clients }) => clients.served }),
}

export const clientsHappy: Measure = {
  id: 'clientsHappy',
  label: 'Clients who paid',
  format: percent,
  start: () => ({
    read: ({ clients: { served, disappointed } }) =>
      served + disappointed > 0 ? served / (served + disappointed) : null,
  }),
}

export const clientsEarned: Measure = {
  id: 'clientsEarned',
  label: 'Paid by clients',
  format: dollars,
  start: () => ({ read: ({ clients }) => clients.earned }),
}

export const engineerSaved: Measure = {
  id: 'engineerSaved',
  label: 'Saved by the engineer',
  format: dollars,
  start: () => ({ read: ({ staff, staffReports }) => staff.filter(({ role }) => role === 'systemsEngineer').reduce((sum, { id }) => sum + (staffReports.people[id]?.saved ?? 0), 0) }),
}

export const goodHolds: Measure = {
  id: 'goodHolds',
  label: 'Orders held back that would have lost money',
  format: percent,
  start: () => ({
    read: ({ staff, staffReports }) => {
      const report = staffReports.people[staff.find(({ role }) => role === 'systemsEngineer')?.id ?? '']
      return report ? report.right / Math.max(1, report.right + report.wrong) : 0
    },
  }),
}

export const heldOrders: Measure = {
  id: 'heldOrders',
  label: 'Orders held back',
  format: (value) => value.toFixed(0),
  start: () => ({
    read: ({ staff, staffReports }) => {
      const report = staffReports.people[staff.find(({ role }) => role === 'systemsEngineer')?.id ?? '']
      return report ? report.right + report.wrong : 0
    },
  }),
}

export const numbersTried: Measure = {
  id: 'numbersTried',
  label: 'Numbers tried',
  format: (value) => value.toFixed(1),
  start: () => ({ read: ({ engineering }) => engineering.tested }),
}

export const outages: Measure = {
  id: 'outages',
  label: 'Machines broke down',
  format: (value) => value.toFixed(1),
  start: () => ({ read: ({ engineering }) => engineering.outages }),
}

export const dealsEarned: Measure = {
  id: 'dealsEarned',
  label: 'Earned with deals',
  format: dollars,
  start: () => ({ read: ({ deals }) => deals.earned }),
}

export const dealsDone: Measure = {
  id: 'dealsDone',
  label: 'Deals done',
  format: (value) => value.toFixed(1),
  start: () => ({ read: ({ deals }) => deals.done }),
}

/** Of the last ones that the game remembers. */
export const perDeal: Measure = {
  id: 'perDeal',
  label: 'Gain of the last deals',
  format: percent,
  start: () => ({
    read: ({ deals: { results } }) => results.reduce((sum, { profit }) => sum + profit, 0) / Math.max(1, results.reduce((sum, { paid }) => sum + paid, 0)),
  }),
}

/** Companies bought before they were on the stock market, among the last deals. */
export const earlyDeals: Measure = {
  id: 'earlyDeals',
  label: 'Of the last deals, companies bought early',
  format: (value) => value.toFixed(1),
  start: () => ({ read: ({ deals }) => deals.results.filter(({ kind }) => kind === 'early').length }),
}

export const earlyGain: Measure = {
  id: 'earlyGain',
  label: 'Gain of these',
  format: percent,
  start: () => ({
    read: ({ deals }) => {
      const early = deals.results.filter(({ kind }) => kind === 'early')
      return early.reduce((sum, { profit }) => sum + profit, 0) / Math.max(1, early.reduce((sum, { paid }) => sum + paid, 0))
    },
  }),
}

const getWorldSales = ({ companies }: GameState): number =>
  Object.values(companies).reduce((sum, { revenueAnnual }) => sum + revenueAnnual, 0)

export const worldSales: Measure = {
  id: 'worldSales',
  label: 'Sales of all companies, 100% = at the start',
  format: percent,
  start: (start) => ({ read: (state) => getWorldSales(state) / getWorldSales(start) }),
}

export const largestCompany: Measure = {
  id: 'largestCompany',
  label: 'Sales of the largest company',
  format: dollars,
  start: () => ({
    read: ({ companies }) =>
      Math.max(...Object.values(companies).map(({ revenueAnnual }) => revenueAnnual)),
  }),
}

export const companyCount: Measure = {
  id: 'companyCount',
  label: 'Companies',
  format: count,
  start: () => ({ read: ({ companies }) => Object.keys(companies).length }),
}

export const stockCount: Measure = {
  id: 'stockCount',
  label: 'Stocks',
  format: count,
  start: () => ({ read: (state) => getMarket(state).stocks.length }),
}

/** Of the industry that has lost most, next to when the game began. */
export const emptiestIndustry: Measure = {
  id: 'emptiestIndustry',
  label: 'Stocks of the emptiest industry, 100% = all of its places',
  format: percent,
  start: () => ({ read: (state) => 1 - Math.max(...getStockGaps(state).values()) }),
}

function getUsualStock(state: GameState): number {
  const sales = getMarket(state).stocks.map(({ id }) => state.companies[id]?.revenueAnnual ?? 0)
  return sales.sort((a, b) => a - b)[Math.floor(sales.length / 2)] ?? 0
}

export const usualStock: Measure = {
  id: 'usualStock',
  label: 'Sales of the middle stock, 100% = at the start',
  format: percent,
  start: (start) => ({ read: (state) => getUsualStock(state) / getUsualStock(start) }),
}

/** Browsers keep about 5 MB. */
export const saveSize: Measure = {
  id: 'saveSize',
  label: 'Size of the save, in KB',
  format: count,
  start: () => ({ read: (state) => JSON.stringify(state).length / 1_000 }),
}

/** How good the traders and analysts could become with what they were born with, on average. Long games depend on it. */
export const teamPromise: Measure = {
  id: 'teamPromise',
  label: 'What a person could become',
  format: (value) => value.toFixed(0),
  start: () => ({
    read: ({ staff }) =>
      mean(
        staff
          .filter(({ role }) => !ROLES[role].isPost)
          .map((person) => getSkillLimit(person) * getPersonModifiers({ traits: person.traits, perks: [] }).outputMult),
      ),
  }),
}
