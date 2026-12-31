import { FIRM_STAGES } from '../data/firmStages'
import type { Destination, WorldId } from '../data/tabs'
import { TICKS_PER_DAY } from '../data/config'
import type { GameState } from '../types/game'
import { getClientsView } from './clientsView'
import { getFactoryView, type FactoryView } from './factoryView'
import { getFirmPathView, type GoalView } from './firmPath'
import { getFundView } from './fundView'
import { getAssetLabel } from './listings'
import { nameTraded } from './options'
import { getMaterialsView } from './materialsView'
import { countSeatedStaff, getOfficeTier, getStaffSlots } from './office'
import { getScoutingView } from './scoutingView'
import { getLifeGoalView } from './lifeGoalView'
import { getDepotSummary, getHudView, getRegimeView, getTradeView } from './selectors'
import { getSalary } from './person'
import { getMainStaff } from './accounts'
import { isWorking } from './staffMember'
import { getRivalSummary } from './rivalsView'
import { isManaged } from './teams'
import { getGroupView } from './subsidiaryView'
import { isPlaceThere } from './worlds'

/** The cards of the overview: the most important numbers of a world at a glance. Only reads. */

type Kind =
  | 'text'
  | 'count'
  | 'money'
  /** Money that was won or lost, with its sign. */
  | 'result'
  /** Money per year, and money per minute. */
  | 'rate'
  | 'minuteRate'
  | 'percent'
  /** A share that went up or down, with its sign. */
  | 'change'
  | 'days'

export interface CardFigure {
  label: string
  value: number | string
  kind: Kind
}

export interface CardContent {
  /** The number that counts most. */
  main: CardFigure
  figures?: CardFigure[]
  /** What fills up. 0 to 1. */
  bars?: { label: string; share: number }[]
  /** One sentence. */
  note?: string | null
}

export interface OverviewCard extends CardContent {
  id: string
  title: string
  place: Destination
}

interface CardDefinition<Source> {
  id: string
  title: string
  /** Where a click leads. */
  place: Destination
  /** Null while there is nothing to show. */
  read: (source: Source) => CardContent | null
}

const text = (label: string, value: string): CardFigure => ({ label, value, kind: 'text' })
const figure = (kind: Kind, label: string, value: number): CardFigure => ({ label, value, kind })
const outOf = (label: string, value: number, all: number): CardFigure => text(label, `${value} of ${all}`)

const BARS_SHOWN = 3
const LINES_SHOWN = 3
const SALES_SHOWN = 20

const getBars = (goals: readonly GoalView[]): CardContent['bars'] =>
  goals.filter(({ isMet }) => !isMet).slice(0, BARS_SHOWN).map(({ label, share }) => ({ label, share }))

/** What rose and fell most lately. */
function getExtremes(state: GameState): CardFigure[] {
  const moves = Object.entries(state.assets)
    .map(([id, { price, history }]) => ({ id, change: price / (history[0] ?? price) - 1 }))
    .sort((a, b) => b.change - a.change)
  return [moves[0], moves.at(-1)].flatMap((move, i) =>
    move ? [figure('change', `${i === 0 ? 'Best' : 'Worst'} lately: ${getAssetLabel(state, move.id).ticker}`, move.change)] : [],
  )
}

/** In the order of the screen. Another card is one more entry. */
const FIRM_CARDS: readonly CardDefinition<GameState>[] = [
  {
    id: 'goals',
    title: 'Goals',
    place: { tab: 'firm', page: 'goals' },
    read: (state) => {
      const { stage, number, next, reputation, upcoming } = getFirmPathView(state)
      return {
        main: text(`Stage ${number} of ${FIRM_STAGES.length}`, stage.name),
        figures: [figure('count', 'Reputation', reputation)],
        bars: getBars(next ? next.goals : upcoming.map(({ goal }) => goal)),
        note: next ? `Next: ${next.stage.name}` : upcoming[0] && `Next milestone: ${upcoming[0].name}`,
      }
    },
  },
  {
    id: 'team',
    title: 'Team',
    place: { tab: 'staff', page: 'team' },
    read: (state) => {
      const staff = getMainStaff(state.staff)
      if (staff.length === 0) return null
      const tired = staff.reduce((most, member) => (member.burnout > most.burnout ? member : most))
      return {
        main: outOf('At work', staff.filter(isWorking).length, staff.length),
        figures: [
          figure('minuteRate', 'Salaries', staff.reduce((sum, member) => sum + getSalary(member), 0)),
          figure('percent', 'Morale', staff.reduce((sum, { morale }) => sum + morale, 0) / staff.length),
          figure('percent', `Burnout, worst: ${tired.name}`, tired.burnout),
        ],
      }
    },
  },
  {
    id: 'lifeGoals',
    title: 'What people want',
    place: { tab: 'staff', page: 'team' },
    read: (state) => {
      const people = state.staff.filter((member) => !isManaged(state, member)).flatMap((member) => {
        const view = getLifeGoalView(state, member)
        return view ? [{ name: member.name, view }] : []
      })
      const closest = people
        .flatMap(({ name, view: { now } }) => (now ? [{ label: `${name.split(' ')[0]}: ${now.short}`, share: now.share }] : []))
        .sort((a, b) => b.share - a.share)
      if (closest.length === 0) return null
      return {
        main: figure('count', 'Goals reached so far', people.reduce((sum, { view }) => sum + view.reached, 0)),
        bars: closest.slice(0, BARS_SHOWN),
      }
    },
  },
  {
    id: 'rivals',
    title: 'Next door',
    place: { tab: 'firm', page: 'rivals' },
    read: (state) => {
      const rival = getRivalSummary(state)
      if (!rival) return null
      return {
        main: figure('money', rival.name, rival.worth),
        figures: [figure('count', 'People', rival.people), ...(rival.known.length > 0 ? [figure('count', 'Whom you know', rival.known.length)] : [])],
        note: rival.last ? `Last: ${rival.last}` : undefined,
      }
    },
  },
  {
    id: 'depot',
    title: 'Depot',
    place: { tab: 'depot' },
    read: (state) => {
      const { worth, gain, count, largestStock, largestIndustry } = getDepotSummary(state)
      return {
        main: figure('money', 'All shares', worth),
        figures: [figure('result', 'Gain so far', gain), figure('count', 'Stocks and funds', count)],
        bars: [largestStock, largestIndustry].flatMap((entry) => (entry ? [{ label: `In ${entry.title}`, share: entry.share }] : [])),
      }
    },
  },
  {
    id: 'trades',
    title: 'Trades',
    place: { tab: 'staff', page: 'trades' },
    read: (state) => {
      const { positions, trades } = state.desk
      const results = trades.flatMap(({ profit }) => profit ?? []).slice(0, SALES_SHOWN)
      const last = trades[0] && getTradeView(state, trades[0])
      if (positions.length === 0 && !last) return null
      return {
        main: results.length === 0
          ? figure('count', 'Open trades', positions.length)
          : figure('result', results.length === 1 ? 'Last sale' : `Last ${results.length} sales`, results.reduce((sum, profit) => sum + profit, 0)),
        figures: results.length === 0 ? [] : [
          outOf('With a gain', results.filter((profit) => profit > 0).length, results.length),
          figure('count', 'Open trades', positions.length),
        ],
        note: last && `Last: ${last.traderName} ${last.actionType === 'buy' ? 'bought' : 'sold'} ${nameTraded(last.ticker, last.option)}`,
      }
    },
  },
  {
    id: 'clients',
    title: 'Clients',
    place: { tab: 'firm', page: 'clients' },
    read: (state) => {
      const view = getClientsView(state)
      if (!view) return null
      const { jobs, offers, earned, served } = view
      return {
        main: figure('count', 'Running deals', jobs.length),
        figures: [
          ...jobs.slice(0, LINES_SHOWN).map(({ name, gain }) => figure('change', name, gain)),
          figure('count', 'Waiting for an answer', offers.length),
          figure('money', `Earned with ${served} happy ${served === 1 ? 'client' : 'clients'}`, earned),
        ],
      }
    },
  },
  {
    id: 'fund',
    title: 'My fund',
    place: { tab: 'firm', page: 'fund' },
    read: (state) => {
      const view = getFundView(state)
      return (
        view && {
          main: figure('money', 'Money in the fund', view.worth),
          figures: [
            figure('change', 'Return since the start', view.totalReturn),
            figure('money', 'Fees for your firm so far', view.feesPaid),
            figure('days', 'Next report in', view.daysToReport),
          ],
        }
      )
    },
  },
  {
    id: 'market',
    title: 'Market',
    place: { tab: 'market', page: 'assets' },
    read: (state) => {
      const { name, forecast } = getRegimeView(state)
      return {
        main: text('Now', name),
        figures: getExtremes(state),
        note: forecast && `${forecast.name} is coming soon`,
      }
    },
  },
  {
    id: 'gems',
    title: 'Hidden gems',
    place: { tab: 'market', page: 'gems' },
    read: (state) => {
      const { stakes } = getScoutingView(state)
      if (stakes.length === 0) return null
      return {
        main: figure('money', 'Your parts of small companies', stakes.reduce((sum, { worth }) => sum + worth, 0)),
        figures: stakes.slice(0, LINES_SHOWN).map(({ name, worth }) => figure('money', name, worth)),
      }
    },
  },
  {
    id: 'office',
    title: 'Office',
    place: { tab: 'office', page: 'office' },
    read: (state) => {
      const { upkeepPerMinute, overheadCoverage } = getHudView(state)
      return {
        main: text('Now in', getOfficeTier(state).name),
        figures: [
          outOf('Seats taken', countSeatedStaff(state), getStaffSlots(state)),
          figure('minuteRate', 'Running costs', upkeepPerMinute),
          figure('percent', 'Paid by dividends', overheadCoverage),
        ],
      }
    },
  },
  {
    id: 'rules',
    title: 'Automation',
    place: { tab: 'automation', page: 'rules' },
    read: (state) => {
      const { rules, log } = state.automation
      if (rules.length === 0) return null
      const last = log[0]
      return {
        main: outOf('Rules that are on', rules.filter(({ enabled }) => enabled).length, rules.length),
        figures: last
          ? [
              text('Last order', `${last.actionType === 'buy' ? 'Bought' : 'Sold'} ${getAssetLabel(state, last.assetId).ticker}`),
              figure('days', 'How long ago', Math.floor((state.tick - last.tick) / TICKS_PER_DAY)),
            ]
          : [],
      }
    },
  },
]

interface CompanySource {
  state: GameState
  company: FactoryView
}

const COMPANY_CARDS: readonly CardDefinition<CompanySource>[] = [
  {
    id: 'production',
    title: 'Production',
    place: { tab: 'factory', page: 'sites' },
    read: ({ company }) => ({
      main: figure('percent', 'Orders you can fill', company.delivered),
      figures: [
        figure('rate', 'Customers want', company.ordersAnnual),
        figure('rate', 'You sell', company.revenueAnnual),
      ],
      note: company.advice,
    }),
  },
  {
    id: 'plants',
    title: 'Plants',
    place: { tab: 'factory', page: 'sites' },
    read: ({ company: { sites, lineCount } }) => {
      const waits = sites.flatMap(({ status, daysLeft, work, nextLineDays }) =>
        [status === 'applied' ? daysLeft : null, work?.nextDays ?? null, nextLineDays].filter((days) => days !== null),
      )
      return {
        main: figure('count', 'Lines', lineCount),
        figures: [
          figure('count', 'Sites', sites.length),
          figure('count', 'Lines being built', sites.reduce((sum, { building }) => sum + building, 0)),
          ...(waits.length > 0 ? [figure('days', 'Next thing ready in', Math.min(...waits))] : []),
        ],
      }
    },
  },
  {
    id: 'people',
    title: 'Staff',
    place: { tab: 'team', page: 'people' },
    read: ({ company: { plants, companySeats, workers } }) => {
      const seats = [...plants.flatMap((plant) => plant.seats), ...companySeats]
      return {
        main: outOf('Jobs taken', seats.filter(({ person }) => person).length, seats.length),
        figures: [outOf('Workers', workers.count, workers.needed)],
      }
    },
  },
  {
    id: 'conditions',
    title: 'Working conditions',
    place: { tab: 'factory', page: 'work' },
    read: ({ company: { conditions } }) => ({
      main: figure('percent', 'Mood of the workers', conditions.mood),
      bars: [{ label: 'Cleanliness', share: conditions.cleanliness }],
      note: conditions.reasons[0] && `Counts most: ${conditions.reasons[0].label}`,
    }),
  },
  {
    id: 'stock',
    title: 'Stock market',
    place: { tab: 'factory', page: 'money' },
    read: ({ company: { stock, profitAnnual } }) =>
      stock.isListed
        ? {
            main: figure('money', 'Your company is worth', stock.marketCap),
            figures: [
              figure('money', `One share of ${stock.ticker}`, stock.price),
              figure('percent', 'Sold to investors', stock.floatShare),
            ],
          }
        : {
            main: text('Now', 'Not listed'),
            bars: [{ label: 'Profit it takes', share: Math.min(1, Math.max(0, profitAnnual / stock.minProfit)) }],
          },
  },
  {
    id: 'brand',
    title: 'Your name',
    place: { tab: 'factory', page: 'sales' },
    read: ({ company: { brand } }) => ({
      main: figure('count', `${brand.kind === 'brand' ? 'Brand' : 'Reputation'}, from 1 to 100`, Math.round(brand.level)),
      figures: [
        figure('count', 'Usual for this product', Math.round(brand.usual)),
        figure('count', 'Heading for', Math.round(brand.deserved)),
      ],
    }),
  },
  {
    id: 'orders',
    title: 'Big orders',
    place: { tab: 'factory', page: 'sales' },
    read: ({ company: { bigOrders } }) =>
      bigOrders && bigOrders.running.length > 0
        ? {
            main: figure('count', 'Running', bigOrders.running.length),
            bars: bigOrders.running.slice(0, BARS_SHOWN).map(({ customer, share }) => ({ label: customer, share })),
          }
        : null,
  },
  {
    id: 'subsidiaries',
    title: 'Subsidiaries',
    place: { tab: 'subsidiaries', page: 'own' },
    read: ({ state }) => {
      const group = getGroupView(state)
      if (!group || group.companies.length === 0) return null
      return {
        main: figure('rate', 'They earn', group.profitAnnual),
        figures: group.companies
          .slice(0, LINES_SHOWN)
          .map(({ name, profitAnnual }) => figure('rate', name, profitAnnual)),
      }
    },
  },
  {
    id: 'materials',
    title: 'Materials',
    place: { tab: 'materials', page: 'needs' },
    read: ({ state }) => {
      const view = getMaterialsView(state)
      if (!view || view.materials.length === 0) return null
      const { materials, mines } = view
      return {
        main: figure('rate', 'Extra cost of the prices now', materials.reduce((sum, { extraAnnual }) => sum + extraAnnual, 0)),
        figures: [
          outOf('With a contract', materials.filter(({ contract }) => contract).length, materials.length),
          figure('count', 'Own mines', mines.length),
        ],
      }
    },
  },
]

/** Reads the cards of one world whose place is there now. */
function readCards<Source>(
  state: GameState,
  world: WorldId,
  cards: readonly CardDefinition<Source>[],
  source: Source,
): OverviewCard[] {
  return cards.flatMap(({ id, title, place, read }) => {
    const content = isPlaceThere(state, world, place) ? read(source) : null
    return content ? [{ id, title, place, ...content }] : []
  })
}

const READERS: Readonly<Record<WorldId, (state: GameState) => OverviewCard[]>> = {
  firm: (state) => readCards(state, 'firm', FIRM_CARDS, state),
  company: (state) => {
    const company = getFactoryView(state)
    return company ? readCards(state, 'company', COMPANY_CARDS, { state, company }) : []
  },
}

export const getOverview = (state: GameState, world: WorldId): OverviewCard[] => READERS[world](state)
