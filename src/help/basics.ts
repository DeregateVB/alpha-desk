import { formatDays, formatMoney, formatWholeMoney, PER_LONG } from '../components/format'
import {
  AFK_EARNING_SHARE,
  AFK_LEARNING_SHARE,
  RESCUE_FEE,
  RESCUE_LIMIT,
  RESCUE_LOAN,
  RESCUE_REPAY_FROM,
  BRIEFING_IDLE_SECONDS,
  BRIEFING_MIN_DAYS,
} from '../data/config'
import { getHudView } from '../engine/selectors'
import type { Topic } from './types'
import { percent } from './text'

/** What everyone needs to know first. */
export const BASICS = {
  start: {
    title: 'How the game works',
    short: 'You run a business. You pick the people, and they do the work.',
    more: [
      'The people who work for you decide for themselves. You choose who gets which job, how much money they may use and what they learn. How good their choices are depends on their skill.',
      'There are two ways to grow: a trading firm that invests money, and a company of your own that makes things. Each has its own money, people and tabs. The two buttons at the top switch between them. News, companies and this wiki are the same in both.',
      'Whatever has a dotted line has a hint. Point at it, or tap it on a touch screen. For a button on a touch screen, keep your finger on it.',
    ],
    related: ['skill', 'decisions', 'accounts'],
  },
  netWorth: {
    title: 'Net worth',
    short: 'Everything your firm has: its cash and what its investments would sell for now.',
    sums: ['Cash + shares × their price, for everything the firm holds.'],
    now: (state) => {
      const { netWorth, cash } = getHudView(state)
      return [
        { label: 'Cash', value: formatMoney(cash) },
        { label: 'Net worth', value: formatMoney(netWorth) },
      ]
    },
    related: ['cash', 'accounts'],
  },
  cash: {
    title: 'Cash',
    short: 'Money that is not invested. It pays for people, the office and new trades.',
    more: ['Without cash your running costs become a debt, and the mood of your people drops. A cash reserve keeps traders from investing all of it.'],
    related: ['reserve', 'runningCosts', 'unpaid'],
  },
  accounts: {
    title: 'Separate money',
    short: 'Your trading firm, your fund, your clients and your company each have their own money.',
    more: ['Money never moves from one to another by itself, so a loss in one place cannot ruin the others. The exceptions are the fees that a fund and clients pay your firm.'],
    related: ['netWorth'],
  },
  dividends: {
    title: 'Dividends',
    short: 'What companies pay to whoever owns their shares. They build up all the time and are paid out now and then.',
    sums: [
      'Shares × price × yield.',
      'Running costs are paid from dividends first. What is left goes to your cash, or back into the shares if you want that.',
    ],
    related: ['drip', 'coverage'],
  },
  runningCosts: {
    title: 'Running costs',
    short: 'Salaries, rent, cleaners and the upkeep of your gear. They are paid all the time.',
    sums: ['Dividends pay first, then cash. What neither can cover becomes a debt.'],
    now: (state) => [
      { label: `Costs ${PER_LONG}`, value: formatMoney(getHudView(state).upkeepPerMinute) },
    ],
    tab: 'office',
    related: ['coverage', 'unpaid'],
  },
  coverage: {
    title: 'Overhead coverage',
    short: 'How much of your running costs your dividends pay. From 100% on, your cash stays untouched.',
    sums: ['Dividends ÷ running costs.'],
    related: ['dividends', 'runningCosts'],
  },
  unpaid: {
    title: 'Unpaid costs',
    short: 'Costs that nobody could pay. Morale falls until they are paid, and they are paid before anything else.',
    related: ['runningCosts', 'morale', 'rescue'],
  },
  rescue: {
    title: 'Rescue loan',
    needs: 'feature:rescueLoan',
    short: 'Helps a broke firm to its feet, once. It is paid back by itself when your firm has recovered.',
    sums: [
      `You get ${formatWholeMoney(RESCUE_LOAN)} on top of what you owe, if the firm is worth less than ${formatWholeMoney(RESCUE_LIMIT)}.`,
      `It costs ${percent(RESCUE_FEE)} extra, and is paid back only while the firm is worth more than ${formatWholeMoney(RESCUE_REPAY_FROM)}.`,
    ],
    related: ['unpaid'],
  },
  afk: {
    title: 'AFK mode',
    short: 'For when you leave. You earn less, but nothing bad can happen.',
    more: [
      'Only you start and end it. Without it the game simply goes on while you do something else, and earns more.',
      'Prices, news and contracts stand still. The game does nothing at all while it is closed.',
    ],
    sums: [
      `Everyone earns ${percent(AFK_EARNING_SHARE)} of their own average, after costs, and never less than nothing.`,
      `People learn at ${percent(AFK_LEARNING_SHARE)} of the usual speed.`,
    ],
    related: ['briefing'],
  },
  briefing: {
    title: 'Briefing',
    short: 'What happened while you were gone, and what needs you now.',
    more: [
      `It is there once you have not clicked for ${BRIEFING_IDLE_SECONDS / 60} minutes, or when you come back to a hidden page after ${formatDays(BRIEFING_MIN_DAYS)} or more. The game goes on meanwhile.`,
    ],
    related: ['afk', 'overview'],
  },
  find: {
    title: 'Find anything',
    short: 'Every place in the game, and a search for people, stocks, clients and explanations.',
    more: [
      'It is at the right end of the tabs. With a keyboard, press / or Ctrl and K.',
      'Without a word in it, you see every tab and what it is for, and where something waits for you. Type a word, and press a line to go there.',
      'It only lists what your firm can use now. More comes as the firm grows.',
    ],
    related: ['start', 'overview', 'needsYou'],
  },
  overview: {
    title: 'Overview',
    short: 'The most important numbers of your firm or company at a glance. Press a card to go there.',
    more: [
      'It is the first tab of the trading firm, and of your company once it has a factory. The briefing and the savings list are there too.',
      'You change nothing here. Every card leads to the tab where you can.',
    ],
    tab: 'overview',
    related: ['needsYou', 'briefing', 'savings'],
  },
  road: {
    title: 'Next goal',
    needs: 'feature:road',
    short: 'A suggestion for the beginning, and what comes after it. You can ignore it, go another way or hide it.',
    more: [
      'Nothing in the game waits for it. If you do something later first, it goes on from there.',
      'In the trading firm it ends with a small team in your first office, and in your company once your first hall sells its goods. From then on you decide alone what to aim for.',
    ],
    related: ['overview', 'stages', 'startup'],
  },
  needsYou: {
    title: 'Needs you',
    short: 'What waits for a decision of yours, the most urgent first. Press a line to go there.',
    more: ['A line goes away by itself once it is done. Every other tab shows the first one.'],
    tab: 'overview',
    related: ['overview', 'briefing'],
  },
} satisfies Record<string, Topic>
