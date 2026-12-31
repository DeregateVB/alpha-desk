import { EYE_SOURCES } from '../data/eyes'
import { SKILL_LABELS } from '../data/staff'
import { HISTORY_SPAN, PER_LONG, formatDays, formatPercent } from '../components/format'
import { BOSS_POSTS } from '../data/bosses'
import {
  BIG_LOSS,
  BIG_WIN,
  BOARD_TRIAL_TICKS,
  BOSS_GUESS_SCALE,
  INQUIRY_DAYS,
  VERDICTS_MOST,
  BOSS_COSTS,
  SALES_PART,
  FUND_REVIEW_DAYS,
  BASE_FEE_RATE,
  BASE_SLIPPAGE_RATE,
  DESK_HORIZON_DAYS,
  CHOICE_PAUSE_DAYS,
  DESK_HURDLE,
  EYE_SETTLE_DAYS,
  EVENT_LEAD_DAYS,
  FIRST_LOOK_SHARE,
  IMPRESSION_DAYS,
  LOOK_AGAIN_DAYS,
  LOOK_DAYS,
  MEMORIES_KEPT,
  MEMORY_CALM,
  MEMORY_FULL,
  MEMORY_HALF_DAYS,
  MEMORY_INDUSTRY,
  MISTAKE_HALF,
  MISTAKE_SKILL,
  MISTAKE_TRAP,
  GROWTH_HOPE_YEARS,
  DAYS_PER_YEAR,
  OPINION_DAYS,
  QUIET_DAYS,
  QUIET_EASE,
  QUIET_SIZE,
  TURNED_DOWN_DAYS,
  PRICE_NOISE,
  RULE_JUDGE_DAYS,
  REPORT_INTERVAL_DAYS,
  MERGER_LARGEST_SHARE,
  MERGER_MIN_BUYER,
  MERGER_TICKS,
  TICKS_PER_DAY,
  TRADE_COVER,
  TRADE_LARGEST_CUSTOMER,
  TRADE_LATE_COST,
  TRADE_RUSH_COST,
  TRADE_USUAL_LATE,
  BANKRUPTCY_LOSS_DAYS,
  TURNAROUND_VALUE,
  SCARCITY,
  SIZE_RANGE,
  SMALLEST_CHAIN,
} from '../data/config'
import { ETFS } from '../data/assets'
import { EVENT_CHOICES } from '../data/eventChoices'
import { MERGERS } from '../data/mergers'
import { MISTAKES } from '../data/mistakes'
import { SECTORS } from '../data/sectors'
import { ORIGINS } from '../data/origins'
import { REGIMES } from '../data/regimes'
import {
  BOOK_BY_LEVEL,
  BOOK_BY_SKILL,
  CLUE_DEPTH,
  CLUE_NOTICE,
  EARLY_NEWS_CHANCE,
  JUDGMENT_ERROR,
  LOOK_PATIENCE,
  MISTAKE_INSIGHT,
  ORDER_SLIP,
  OTHERS_BOOK_BY_LEVEL,
  POSITION_SHARE,
  SELF_KNOWLEDGE,
  WATCHLIST_SIZE,
} from '../data/skillCurves'
import { TRADER_STYLES } from '../data/traderStyles'
import { getFactList } from '../engine/companyPage'
import { getMarket } from '../engine/listings'
import { SIGNALS } from '../engine/signals'
import { TRADE_TROUBLES } from '../engine/tradeContracts'
import { onlyOn } from '../engine/switches'
import { atLevels, atSkills, percent } from './text'
import type { MergerNeed } from '../types/game'
import type { Topic } from './types'

const MERGER_REASONS: Record<MergerNeed, string> = {
  losses: 'if it loses money',
  betterProduct: 'for better know-how',
  sameProduct: 'for a rival',
}

/** Stocks, prices and how people trade them. */
export const TRADING = {
  stocks: {
    title: 'Stocks to choose from',
    short: 'Every company here can be traded. A wide market means more chances, but also more to keep an eye on.',
    more: [
      'Your people look through the market themselves. Weak ones overlook most of it, and good ones find the best chances.',
      'Bad companies go bankrupt and leave the stock market. Some time later a good young one from the same industry takes the place, so there is always about the same choice.',
    ],
    now: (state) =>
      SECTORS.map(({ id }) => ({
        label: id,
        value: String(getMarket(state).stocks.filter(({ sector }) => sector === id).length),
      })),
    tab: 'market',
    related: ['prices', 'etf'],
  },
  depot: {
    title: 'Depot',
    needs: 'feature:depot',
    short: 'All shares of your firm in one place: what they are worth, who holds them and why.',
    more: [
      'It is only for looking. Your people decide what to buy and sell.',
      'Look at the same shares by stock, by trader, by industry, and by team once you have an extra one. Is most of your money in one place? Then one bad day there hits all of your traders at once.',
      'Tap a stock to see what its holders had in mind when they bought it, and what they think of it now.',
      'Shares without a trader were bought by a rule, or somebody left them behind. Your traders sell those bit by bit, unless a rule still trades them.',
    ],
    sums: [
      'With extra teams, it opens with the shares of all teams together. You can also pick one team. The hedge fund stays apart, because its money belongs to investors.',
      'The gain of a share is what it is worth now, less all that was paid for it. Fees and clumsy orders count as paid.',
      'The curve of what the shares are worth also moves when your traders buy or sell. The curve of what they earned does not: it adds up open gains, finished sales and dividends.',
      'A stock that a fund holds counts as part of the fund. Its page says how much more of it you have that way. For a fund that rises when stocks fall, that number is below 0.',
    ],
    tab: 'depot',
    related: ['desk', 'thoughts', 'netWorth'],
  },
  prices: {
    title: 'What moves a price',
    short: 'A price follows how the company does and what investors expect. Every large move has a reason.',
    more: ['The market shows for each stock what moved it most lately.'],
    sums: [
      'Customers come and go, and so sales and profit change.',
      `Every ${formatDays(REPORT_INTERVAL_DAYS)} the company reports. Until then only good analysts have an idea of what is coming.`,
      `Investors take the last report and expect its growth to go on for about ${formatDays(GROWTH_HOPE_YEARS * DAYS_PER_YEAR)}. That is what they think the stock is worth.`,
      'The price moves toward that. News, the mood of the market and large orders push it on the way.',
      `Only ${percent(PRICE_NOISE)} of the usual ups and downs of a stock are pure chance.`,
    ],
    tab: 'market',
    related: ['regime', 'news', 'scarcity', 'growth'],
  },
  regime: {
    title: 'Mood of the market',
    short: 'Good and bad times for all stocks at once. They take turns.',
    more: ['Good people see the next change coming a little earlier. Nobody knows it for sure.'],
    list: {
      title: 'The times',
      entries: () => REGIMES.map(({ name, description }) => ({ name, text: description })),
    },
    tab: 'market',
    related: ['prices'],
  },
  etf: {
    title: 'Funds (ETFs)',
    short: 'Many stocks in one. It moves less than a single stock, and one bad company hardly hurts.',
    sums: [
      'Its price follows its stocks, each by its weight. An inverse fund goes the other way.',
      'A small fee is taken from its dividends.',
      `Most funds have a rule, such as all stocks of an industry. Every ${formatDays(FUND_REVIEW_DAYS)} each fund looks which stocks fit by now. A large company is a large part of it, and your own company gets in like any other.`,
    ],
    list: {
      title: 'The funds',
      entries: () => ETFS.map(({ name, ticker, constituents }) => ({ name: `${name} (${ticker})`, text: `${constituents.length} stocks when a game starts.` })),
    },
    tab: 'market',
    related: ['dividends', 'regime'],
  },
  companyFigures: {
    title: 'Figures of a company',
    short: 'What everyone can look up about a company, by its last report.',
    list: { title: 'What they mean', entries: getFactList },
    tab: 'companies',
    related: ['prices', 'growth'],
  },
  drip: {
    title: 'Reinvesting dividends',
    short: 'Dividends buy more of the same shares, without costs. Off: they come as cash, and your traders decide.',
    more: [
      'It counts for the whole firm. Whoever looks after the shares also looks after the new ones.',
      'Running costs are paid first. While your reserve is not full, dividends come as cash.',
    ],
    tab: 'staff',
    related: ['dividends'],
  },
  tradingCosts: {
    title: 'Fees and slippage',
    short: 'What every trade costs. The fee goes to the exchange, and slippage is the slightly worse price you get.',
    sums: [
      `Fee: ${percent(BASE_FEE_RATE)} of each trade. Slippage: ${percent(BASE_SLIPPAGE_RATE)}. Bonuses lower both.`,
      `Traders with little execution lose more on top: ${atSkills(ORDER_SLIP, percent)}.`,
    ],
    related: ['trader', 'scarcity', 'bonuses'],
  },
  scarcity: {
    title: 'Limited shares',
    short: 'There are only so many shares of each company. The more of them you hold, the dearer the rest gets.',
    sums: [
      `Whoever holds every share has pushed the price up by ${formatPercent(Math.exp(SCARCITY) - 1, 0)}. The way there is gradual.`,
      'Selling moves the price back down the same way, so buying and selling again never makes money.',
    ],
    related: ['prices'],
  },
  desk: {
    title: 'How traders trade',
    short: 'Traders pick what looks best, study it, and then do what they believe is right. Or nothing.',
    more: [
      'You do not pick their trades. You pick the trader, what they look at and how much money they get.',
      `Nobody can follow a whole large market. Someone who works on all of it watches some stocks and funds at a time (${atSkills(WATCHLIST_SIZE, String)}), and drops or picks up a few every now and then. An industry fits completely.`,
    ],
    sums: [
      `They look for signs of where a price goes within about ${formatDays(DESK_HORIZON_DAYS)}.`,
      'They only trade if the gain they expect is larger than the costs.',
      'Once their budget is used up, they also sell what they still like for something they like clearly more.',
      `Risk control sets how much of their budget goes into one stock: ${atSkills(POSITION_SHARE)}.`,
      'With an analyst who covers the same stock, they judge it better.',
    ],
    list: {
      title: 'What they look at',
      entries: () =>
        onlyOn('signal', SIGNALS).map(({ buyReason, sellReason }) => ({ name: buyReason, text: `Or the opposite: ${sellReason.toLowerCase()}.` })),
    },
    tab: 'staff',
    related: ['look', 'decisions', 'trader'],
  },
  look: {
    title: 'Thinking about a trade',
    short: 'A trader picks what looks best, studies it for a while, and only then decides whether they really do it.',
    more: [
      'What looked good may be gone by then, so not every look ends with a trade.',
      'Right after a trade they hesitate to take it back, unless there is a report, news or a clear move of the price. Patient people hesitate more, a day trader less.',
      'Big news cannot wait. Neither can a rule of the house, the risk officer or investors who want their money.',
    ],
    sums: [
      `A look takes about ${formatDays(LOOK_DAYS)}. Weak traders are less patient, by this factor: ${atSkills(LOOK_PATIENCE, (value) => value.toFixed(1))}.`,
      `With idle money it goes faster, and with all of it idle in ${percent(FIRST_LOOK_SHARE)} of the time.`,
      `Whoever finds nothing looks around again after ${formatDays(IMPRESSION_DAYS)} to ${formatDays(LOOK_AGAIN_DAYS)}, fast traders sooner.`,
    ],
    tab: 'staff',
    related: ['desk', 'decisions', 'turnedDown'],
  },
  turnedDown: {
    title: 'Doubts after a no',
    needs: 'feature:turnedDown',
    short: 'A trader who has studied something and left it does not pick it again at once. Whoever finds no trade for a long time settles for a smaller one.',
    more: [
      'A report, news or a clear move of the price ends the doubt at once. Once they do study it again, they judge it as it is.',
      'Settling helps most when nearly all of their money lies idle. They still only buy what they expect a gain from.',
    ],
    sums: [
      `The doubt fades within ${formatDays(TURNED_DOWN_DAYS)}. Whoever is good at risk control doubts more.`,
      `After ${formatDays(QUIET_DAYS.from)} without any trade they start to settle for less. After ${formatDays(QUIET_DAYS.full)} they give up to ${percent(QUIET_EASE)} of what they usually ask for, and of their caution.`,
      `Such a trade gets ${percent(QUIET_SIZE)} of the usual money.`,
    ],
    tab: 'staff',
    related: ['look', 'opinions', 'decisions'],
  },
  opinions: {
    title: 'How traders think',
    short: 'What each trader sees in a stock, what they expect, and how sure they are. Skill changes how they think, not their luck.',
    more: [
      'Someone who has watched one video about trading sees a headline and a price that goes up, and is completely sure.',
      'A master asks how much of it is in the price already, what the next report will say and when the good times end. They also know when they do not know enough.',
      'Everyone can be wrong. A new surprise is new for the best trader too.',
    ],
    sums: [
      `First, what comes to their mind. The chance for a usual clue, such as the end of good times: ${atSkills(CLUE_NOTICE)}. A headline is easier to see, and the next report much harder. Studying a trade is a second chance.`,
      `Then, whether they stop at the first thought, such as good news that is in the price already. This much of the way to the truth they go: ${atSkills(CLUE_DEPTH)}.`,
      'Quant counts for prices and reports, macro sense for the market and for thinking ahead, and execution for how much of the news is over.',
      `Then, how sure they are. Risk control says how well they know what they do not know: ${atSkills(SELF_KNOWLEDGE)}.`,
      `A trade that they are sure of and expect much from gets up to ${SIZE_RANGE[1]} times the usual money, and a doubtful one down to ${percent(SIZE_RANGE[0])}.`,
      `They think a stock through anew about every ${formatDays(OPINION_DAYS)}.`,
    ],
    tab: 'market',
    related: ['thoughts', 'desk', 'decisions'],
  },
  chains: {
    title: 'Thinking ahead',
    short: 'What follows from a price: dear oil makes transport dearer later, and then whoever ships a lot earns less.',
    more: [
      'Everyone sees that oil is dear. Few ask who will pay for it, and that is a chance before the price of the stock moves.',
      'It also works the other way. Dear oil gets cheaper again, so an oil company that looks great now may not stay great.',
      'The story of a trade shows what they followed, such as: dear oil, then dearer transport, which it needs.',
    ],
    sums: [
      'The game works out how the price of every good goes on if nothing new happens. Costs pass on along the recipes, a little weaker and later at each step, and events fade.',
      `Then it works out what each company would earn at those prices, over the next ${formatDays(DESK_HORIZON_DAYS)}.`,
      `Less than ${percent(SMALLEST_CHAIN)} for a stock is not worth a thought.`,
      'It is the hardest thing that a trader can think of. Macro sense decides how likely that is, and how far they think it through.',
    ],
    tab: 'market',
    related: ['opinions', 'thoughts', 'desk'],
  },
  eyes: {
    title: 'Pictures from above',
    needs: 'feature:eyes',
    short: 'Satellites count customers and lorries. So your traders can see how a company does before its reports say it.',
    more: [
      'You choose what gets counted and which industry it looks at. Your traders read the pictures by themselves, so it helps only where they work. They keep a closer eye on companies that they have pictures of.',
      'A beginner sees a full car park and buys. A master asks whether the team can keep up, and whether everybody expects it already.',
      'Nothing about it is luck: the pictures show the customers that a company really has now. What becomes of them can still change.',
      'The story of a trade says when pictures spoke for it, and the page adds up whether they were worth their money.',
    ],
    sums: [
      `After you point it at another industry, it needs ${formatDays(EYE_SETTLE_DAYS)} until there is something to compare.`,
      'You pay for each industry that it looks at. If it looks nowhere, it costs nothing.',
      'Its part of a trade is as large as its part in what spoke for buying.',
    ],
    list: {
      title: 'What can be counted',
      entries: () => EYE_SOURCES.map(({ name, description, skill }) => ({ name, text: `${description} Read with ${SKILL_LABELS[skill].toLowerCase()}.` })),
    },
    tab: 'office',
    related: ['opinions', 'thoughts', 'mistakes', 'runningCosts'],
  },
  thoughts: {
    title: 'Why they made a trade',
    short: 'Click the reason of a trade to see what the trader saw, expected and got wrong.',
    more: [
      'It is written down at the moment of the decision, so nobody makes up a better reason afterwards.',
      'While a trade is open, you see what they saw and expected. Once it is over, you also see what was really likely, what never came to their mind and where they thought too simply.',
      'A good idea can lose money and a bad one can win. That is why the end of a trade says which of them it was.',
    ],
    sums: [
      `All of it is about the next ${formatDays(DESK_HORIZON_DAYS)}. A stock has to bring more than ${percent(DESK_HURDLE)} in that time, or the money is better used elsewhere.`,
      'What they expect is what was really likely, less what they never thought of, plus what they took too simply or fell for. Skill makes all of these mistakes smaller.',
      'Someone who picks from many stocks often picks the one that they overrate most. So a weak trader expects far too much.',
    ],
    tab: 'staff',
    related: ['opinions', 'desk', 'decisions', 'style'],
  },
  mistakes: {
    title: 'Learning from mistakes',
    short: 'After a trade that was a mistake, a trader may see what they got wrong, and is less likely to do it again.',
    more: [
      'It is in the story of the trade, and all of it is on the stats page of the trader.',
      'After a loss, weak traders blame bad luck. After a lucky win, they think it was skill. Good ones see the mistake in both.',
      'If it really was a good idea that went another way, there is nothing to learn.',
      'So two traders with the same skills become different people, by what happened to them.',
    ],
    sums: [
      'What made them expect too much counts: something they fell for, took too simply or never thought of. The largest of them is the mistake.',
      `The chance to see it after a loss follows from risk control: ${atSkills(MISTAKE_INSIGHT)}. After a win it is much smaller.`,
      `After ${MISTAKE_HALF} lessons about one thing, half of it is learned. After that each one brings less, but there is always a little more.`,
      `In the end they fall for hypes and false stories up to ${percent(MISTAKE_TRAP)} less. For everything else, up to ${percent(MISTAKE_SKILL)} of what is missing to top skill comes on top, but only for that one thing.`,
    ],
    list: {
      title: 'What there is to learn',
      entries: () => Object.values(MISTAKES).map(({ name, lesson }) => ({ name, text: `${lesson}.` })),
    },
    tab: 'staff',
    needs: 'feature:mistakes',
    related: ['opinions', 'thoughts', 'stats'],
  },
  memories: {
    title: 'Memories of stocks',
    short: 'A trader remembers the stocks that hurt them or made them rich, and it pulls at what they do with them later.',
    more: [
      'After a big loss, a stock looks worse to them than it is. After a big win, they like to go back to it. Other companies of the same industry remind them of it, too. A clear chance still wins.',
      'Some people take it to heart, and others let go easily. Whoever takes risks dreams of wins, and whoever hates losses keeps them in mind.',
      'What they remember is on their card. The story of a trade says when they remembered something, and when it was what decided.',
    ],
    sums: [
      `A gain of ${percent(BIG_WIN)} or a loss of ${percent(BIG_LOSS)} stays in mind, and the larger it was, the stronger. ${percent(MEMORY_FULL.win)} and ${percent(MEMORY_FULL.loss)} leave the most.`,
      `After ${formatDays(MEMORY_HALF_DAYS)} it is half as strong. Nobody remembers more than ${MEMORIES_KEPT} stocks at a time.`,
      `Other stocks of the industry get ${percent(MEMORY_INDUSTRY)} of the pull.`,
      `Top risk control takes ${percent(MEMORY_CALM)} of the pull away.`,
    ],
    tab: 'staff',
    needs: 'feature:memories',
    related: ['thoughts', 'mistakes', 'decisions'],
  },
  style: {
    title: 'Trading style',
    short: 'How well a trader works on what you gave them, in one word.',
    list: {
      title: 'From worst to best',
      entries: () =>
        TRADER_STYLES.map(({ name, minSkill, description }) => ({ name, text: `From skill ${minSkill}. ${description}` })),
    },
    tab: 'staff',
    related: ['desk', 'skill'],
  },
  budget: {
    title: 'Budget of a trader',
    short: 'How much money a trader may invest. Traders share what is there, so nobody can use up the last dollar.',
    sums: [
      'Your share × (free cash + what they have invested already).',
      'They stop at the money they handle well, unless you let them invest more anyway.',
      'Free cash is your cash without the reserve.',
      'Nobody buys more of a company once 25% of its tradable shares are yours.',
    ],
    tab: 'staff',
    related: ['handles', 'reserve', 'desk'],
  },
  handles: {
    title: 'Money a trader handles well',
    short: 'Up to this amount a trader works at full skill. With more, everything they do gets worse.',
    more: ['You can let them invest more anyway. Beginners lose a lot that way, and good traders rarely gain from it.'],
    sums: [
      'An amount for the job × skill × level × skill tree and items.',
      `By the average of all skills, this part of it counts: ${atSkills(BOOK_BY_SKILL)}.`,
      `Experience counts on top, compared with level 1: ${atLevels(BOOK_BY_LEVEL)}.`,
      `Experienced people handle more in your fund and for clients: ${atLevels(OTHERS_BOOK_BY_LEVEL)}.`,
      'With twice as much money as they handle, half of their skill is left.',
    ],
    tab: 'staff',
    related: ['budget', 'style'],
  },
  reserve: {
    title: 'Cash reserve',
    short: 'Cash that traders and rules leave alone. Running costs and your own purchases may use it.',
    more: ['Nothing is ever sold to fill it up.'],
    related: ['budget', 'cash'],
  },
  events: {
    title: 'Events',
    short: 'Things that happen in the world. They move prices, and some change a company for good.',
    more: [
      'One event can help some companies and hurt others. Some are only the start of a story.',
      'In the long run good and bad ones cancel out.',
    ],
    sums: [
      'An event builds up, is strongest early on, and then fades. News about one company takes a minute or two, and what hits an industry or everyone takes several.',
      'The larger an event, the rarer it is.',
      'News about one company can move its price sharply. What hits many companies moves each of them more slowly.',
    ],
    needs: 'feature:events',
    tab: 'news',
    related: ['news', 'prices'],
  },
  eventChoices: {
    title: 'Decisions during events',
    short: 'Some large events ask you what to do. Without an answer, everything goes on as usual.',
    more: [
      'A question comes only while a falling or rising market, or more or fewer customers in your industry, last. You answer once.',
      'No option is always right. It depends on your people, your lines and your name.',
      'Nothing of it counts in AFK mode.',
    ],
    sums: [
      `In each world there is at most one question every ${formatDays(CHOICE_PAUSE_DAYS)}.`,
      'What an option changes ends with the event. What it does at once, such as customers who come or go, stays.',
      'Investors know that raised prices do not last, so they hardly change the price of your stock.',
    ],
    list: {
      title: 'What you can decide',
      entries: () =>
        EVENT_CHOICES.flatMap(({ question, options }) =>
          options.map(({ name, description, suits }) => ({ name, text: `${question} ${description} ${suits}` })),
        ),
    },
    needs: 'feature:eventChoices',
    related: ['events', 'burnout', 'brand'],
  },
  reserves: {
    title: 'Reserves and bankruptcy',
    short: 'What a company can still lose before it goes bankrupt.',
    more: [
      'Each report says how much is left. While a company loses money, its reserves melt and its price sinks with them. Profits bring them back.',
      'Traders who know what the next report will say get out early. Others wait, and lose more. Some buy on purpose, because a company that recovers gains a lot.',
    ],
    sums: [
      `Reserves last for about ${formatDays(BANKRUPTCY_LOSS_DAYS)} of losses. A stock that goes bankrupt is worth nothing.`,
      `A company with full reserves keeps at least ${formatPercent(TURNAROUND_VALUE, 0)} of a usual price, even while it loses money.`,
    ],
    needs: 'feature:reserves',
    related: ['prices', 'newCompanies'],
  },
  mergers: {
    title: 'Mergers',
    short: 'One company buys another, and the two become one.',
    more: [
      'There is always a reason: the smaller one loses money, makes better products, or is a rival. Everybody hears of a deal at once, and the price goes to the offer.',
      'Holders of the smaller company get cash. In a large deal they get shares of the buyer, and your traders go on with those.',
      'The buyer gets the sales and the know-how. Putting two companies together is hard, so a large deal can go wrong for it later.',
    ],
    sums: [
      `Offers above the price: ${MERGERS.map(({ needs, premium }) => `${formatPercent(premium, 0)} ${MERGER_REASONS[needs]}`).join(', ')}.`,
      `A deal takes about ${formatDays(MERGER_TICKS / TICKS_PER_DAY)}. It falls through if the buyer gets into trouble itself.`,
      `The buyer is at least ${MERGER_MIN_BUYER} times as large, and may not sell more than ${formatPercent(MERGER_LARGEST_SHARE, 0)} of what its industry sells.`,
    ],
    needs: 'feature:mergers',
    related: ['reserves', 'newCompanies', 'news'],
  },
  companyContracts: {
    title: 'Contracts between companies',
    short: 'Companies agree on who supplies whom, for how long and at which price.',
    more: [
      'Stocks depend on each other. When a supplier or a transport company has trouble, goods come late, and its customers pay more to replace them.',
      'If too much is missing, the customer leaves. The supplier loses those sales, its stock falls, and somebody else gets the orders. The news says why.',
      'Skilled traders often notice that a company is about to lose a customer, and sell in time. A good analyst helps them see it.',
      'Nobody tells you that a contract goes badly before it breaks. But you can look up who is on the other side, and how that company does.',
    ],
    sums: [
      `A contract covers up to ${formatPercent(TRADE_COVER, 0)} of what a company needs of a good. One customer never gets more than ${formatPercent(TRADE_LARGEST_CUSTOMER, 0)} of what a supplier sells of it.`,
      `Everyone is late sometimes, so ${formatPercent(TRADE_USUAL_LATE, 1)} of late goods is normal. Beyond that, they cost the customer ${formatPercent(TRADE_RUSH_COST, 0)} of their price on top, and the supplier ${formatPercent(TRADE_LATE_COST, 0)}.`,
      `What holds a supplier back: ${TRADE_TROUBLES.map(({ because }) => because).join(', ')}.`,
      'The price is fixed. If the good gets more expensive, the customer gains and the supplier loses, until the contract ends.',
    ],
    needs: 'feature:trade',
    related: ['prices', 'reserves', 'news'],
  },
  bosses: {
    title: 'Who runs a company',
    short: 'Every listed company has a CEO and heads for finance, operations, sales and research. Good ones make it work better.',
    more: [
      'They change how well the company works, and never the price itself. Investors see it in the reports, and then the price follows.',
      'A CEO picks the team. A good one finds good people. A weak one falls for big names, or keeps friends who are not up to it.',
      'The board looks at what everyone can see: losses, falling sales, or growth that got out of hand. Then it looks for somebody else, and sometimes it blames the wrong one.',
      'People move between companies. Whoever is fired looks for a new job, and a larger company can hire somebody away.',
      'You see no number for how good they are. Look at how sales went since the CEO began, or let an analyst find out.',
    ],
    sums: [
      `Winning customers is ${formatPercent(1 - SALES_PART, 0)} up to the CEO and ${formatPercent(SALES_PART, 0)} up to the head of sales.`,
      `Between the best and the worst head of finance lies about ${formatPercent(BOSS_COSTS, 0)} of a usual profit.`,
      `A CEO is safe for the first ${formatDays(BOARD_TRIAL_TICKS / TICKS_PER_DAY)}.`,
    ],
    list: {
      title: 'Below the CEO',
      entries: () => BOSS_POSTS.map(({ name, description }) => ({ name, text: description })),
    },
    needs: 'feature:bosses',
    related: ['verdicts', 'growth', 'prices', 'companyContracts'],
  },
  verdicts: {
    title: 'What analysts think of a boss',
    needs: 'feature:inquiries',
    short: 'Analysts look into companies and find out how good the people are who run them. Your traders use what they say.',
    more: [
      'It is a guess. A strong analyst is close to the truth, and a weak one can take a bad CEO for a great one. Some believe in their guess more than they should.',
      'Being good is not enough. Once the results have shown it, the price knows it too. What pays is a new boss whom nobody has seen at work yet, so analysts look at those first.',
      'Traders have no time to find it out themselves. They add what the analyst says to everything else, and still decide alone. They keep a closer eye on companies that an analyst likes.',
      'Whoever looked into a company also knows whom it depends on, so your traders see sooner that it may lose a large customer.',
      'When somebody leaves, what the analyst knew about them is worth nothing any more.',
    ],
    sums: [
      `One company takes about ${formatDays(INQUIRY_DAYS)}. More time for digging and good perks make it faster.`,
      `How far off a guess about a person usually is, in points of 99: ${atSkills(JUDGMENT_ERROR, (error) => String(Math.round(error * BOSS_GUESS_SCALE)))}.`,
      `An analyst keeps up to ${VERDICTS_MOST} companies in mind.`,
    ],
    tab: 'companies',
    related: ['bosses', 'advice', 'analyst', 'thoughts'],
  },
  newCompanies: {
    title: 'New companies',
    short: 'Small companies start all the time. Most stay small, some fail, and the best go to the stock market.',
    sums: ['Founders go where prices are good and makers are few. How far they get depends on their idea, which nobody can see.'],
    needs: 'feature:founding',
    related: ['gems', 'growth', 'origins'],
  },
  origins: {
    title: 'Backstories',
    short: 'How a company came to be. It changes how the company starts, so it is a clue to what may become of it.',
    more: [
      'The stories come from what really happened. When a company goes bankrupt, its people may found a new one, or somebody calls its customers. Very large companies sometimes split a part off.',
      'You read it on the page of a company and on hidden gems.',
    ],
    sums: ORIGINS.map(({ headline, clue }) => `${headline.replace('{other}', 'another company').replace(/^./, (first) => first.toUpperCase())}: ${clue}`),
    needs: 'feature:origins',
    related: ['newCompanies', 'gems'],
  },
  news: {
    title: 'Early news and tips',
    needs: 'feature:newsAnalysts',
    short: 'Analysts can hear of events before everyone else, and tell your traders.',
    sums: [
      `Something is certain ${formatDays(EVENT_LEAD_DAYS)} before it happens. The chance that an analyst hears of it in time: ${atSkills(EARLY_NEWS_CHANCE, (chance) => formatPercent(1 - (1 - chance) ** EVENT_LEAD_DAYS, 0))}.`,
      'Someone with one field hears more about it than someone who watches everything.',
      'Some stories are not true. Weak analysts believe more of them, and nobody can tell you which.',
    ],
    tab: 'news',
    related: ['events', 'analyst', 'prices'],
  },
  automation: {
    title: 'Automation rules',
    needs: 'feature:automation',
    short: 'Rules that buy or sell by themselves when something happens, such as a fall in price.',
    more: [
      'A rule applies to everything, one industry, one stock or the trades of one trader. The trader carries it out.',
      'Rules that buy may hold about as much as your traders handle themselves. More people make room for more.',
      'After a stop loss nobody buys the same stock again for a while.',
      'They run in order, the first one first. Each stock is traded by at most one rule at a time.',
      'After a trade a rule waits for its cooldown. Rules leave your cash reserve alone.',
    ],
    tab: 'automation',
    related: ['ruleResult', 'reserve', 'tradingCosts'],
  },
  ruleResult: {
    title: 'Does a rule help?',
    needs: 'feature:ruleResults',
    short: 'Whether the orders of a rule helped, compared with not placing them.',
    more: [
      'Each set of settings has its own result. Change a number, wait for some orders, and see whether what you had before was better or worse.',
      'It says "could be luck" or "no clear difference yet" until there are enough orders that agree with each other.',
    ],
    sums: [
      `Every order is judged ${formatDays(RULE_JUDGE_DAYS)} later.`,
      'For something bought: what a sale would bring in then, less what was paid.',
      'For something sold: what it brought, less what a sale would bring in then.',
      'Settings are compared by what their orders did in the same time, because a rule that trades more often also changes more.',
      'It shows no dollars, because your traders make up for part of it with other trades. An amount for the whole firm would be wrong.',
    ],
    tab: 'automation',
    related: ['automation', 'tradingCosts'],
  },
  priceChange: {
    title: 'Change',
    short: `How much the price moved in the last ${HISTORY_SPAN}.`,
    tab: 'market',
    related: ['prices'],
  },
  yield: {
    title: 'Yield',
    short: `Dividends ${PER_LONG}, compared with the price of the share.`,
    sums: ['Dividends ÷ price. When the price falls, the yield rises.'],
    tab: 'market',
    related: ['dividends'],
  },
} satisfies Record<string, Topic>
