import {
  formatArea,
  formatDays,
  formatMinuteRate,
  formatPercent,
  formatRate,
  formatShareRate,
  formatWholeMoney,
  formatYears,
  PER_LONG,
} from '../components/format'
import {
  AWAY_SKILL,
  BIG_ORDER_LATE_COST,
  BIG_ORDER_MARGIN,
  BRANCH_HEAD_START,
  CONTRACT_DAYS,
  CONTRACT_PRICE_WEIGHT,
  USUAL_CONTRACT_LIMIT,
  EXTRA_MONEY_DAYS,
  FLOAT_OPTIONS,
  LEADER_REVIEW_DAYS,
  LEANING_STRENGTH,
  LISTING_FEE,
  LISTING_PROFIT_OF_LOAN,
  LOAN_INTEREST_ANNUAL,
  LOGISTICS_FIRM_TRUCKS,
  MIN_DELIVERY,
  GUIDED_LINES,
  LEAST_GUIDANCE,
  MINE_COST_RISE,
  NEARBY_LINES,
  REGION_ROOM_LOANS,
  OVERLOAD_LEAST,
  OVERLOAD_WORK,
  OWN_MATERIALS_PRICE,
  QUALITY_STEP,
  RESEARCH_CATCH_UP,
  RETOOL_COST,
  LAND_UPKEEP,
  SCARCITY_DELAY,
  SECTION_AREA,
  SECTION_SETUP,
  SHIFT_COST,
  SIDE_JOB_SKILL,
  SPOT_FREIGHT_PRICE,
  STARTUP_DEPOSIT_LOAN,
  STARTUP_MATERIALS,
  STARTUP_POOR_PAY,
  STARTUP_SKILL_SPEED,
  TAKEOVER_PREMIUM,
  TALENT_PICKS,
  TALENT_ROOM,
  TALENT_WAGE,
  TEAM_REVIEW_DAYS,
  TRUCK_LIFE_YEARS,
  TRUCK_PRICE,
  TRUCK_YARD_ANNUAL,
  VISIT_COSTS,
  VISIT_DAYS,
  VISIT_GROWTH,
  VISIT_RESEARCH,
  WORK_FROM_MOOD,
} from '../data/config'
import { BUILDING_MATERIALS, CREW_OPTIONS } from '../data/construction'
import { FREIGHT_OFFERS } from '../data/freight'
import { INDUSTRIES } from '../data/industries'
import { KEY_POSTS } from '../data/keyPeople'
import { MANAGEMENT_POSTS } from '../data/management'
import { MINES } from '../data/mines'
import { REGIONS } from '../data/regions'
import { SITE_TIERS } from '../data/sites'
import { SITE_UPGRADES } from '../data/siteUpgrades'
import { HANDLED_GROWTH, LEADERSHIP, LINES_BY_LEVEL, LINES_BY_SKILL, PLANTS_BY_LEVEL, MONEY_WELL_SPENT, RESEARCH_SPEED, SHIFT_OUTPUT, SUPPLY_SAVING, VISIT_SKILL } from '../data/skillCurves'
import { HELPER_TYPES, STARTUP_CUSTOMERS, STARTUP_PLACES, STARTUP_TOOLS } from '../data/startup'
import { WISHES } from '../data/wishes'
import { WORKER_TIERS } from '../data/workers'
import { getMoodNotes } from '../engine/conditions'
import { getGoodName } from '../engine/goods'
import { yearlyToGrowth } from '../engine/realTime'
import { getDeposit } from '../engine/startup'
import { onlyOn, type SwitchKind } from '../engine/switches'
import { atSkills, percent } from './text'
import type { Topic } from './types'

interface Described {
  id: string
  name: string
  description: string
}

/** With `kind`, entries that are switched off are left out. */
const describe = (title: string, registry: readonly Described[], kind?: SwitchKind) => ({
  title,
  entries: () => (kind ? onlyOn(kind, registry) : registry).map(({ name, description }) => ({ name, text: description })),
})

/** A change such as -8% or +10%. */
const change = (share: number) => `${share < 0 ? '−' : '+'}${formatPercent(Math.abs(share), 0)}`

/** The company that the player founds, and how all companies work. */
export const COMPANY = {
  ownCompany: {
    title: 'Your own company',
    needs: 'feature:ownCompany',
    short: 'It makes and sells goods, from a garage to a world company, with its own money. Your trading firm is not touched.',
    more: [
      'You get permits, build sites, buy lines and pick the people. They decide about workers, trucks and the pace of the lines.',
      'You can start again at any time by closing it.',
    ],
    sums: [
      'Profit = sales − costs. Sales are orders, or what your lines can make if that is less.',
      'Fixed costs, such as wages of managers and upkeep of sites, are paid even without orders.',
    ],
    list: describe('What it can make', INDUSTRIES, 'industry'),
    tab: 'factory',
    related: ['startup', 'orders', 'sites', 'plantTeam', 'loan'],
  },
  startup: {
    title: 'Garage and workshop',
    needs: 'feature:startup',
    short: 'Your company starts at home, with a little saved money and one helper. Everyone picks and finishes orders by themselves.',
    more: [
      'You decide whom you work for, what to buy and who joins. After the garage comes a rented workshop, and then the first hall.',
      'The hall is the factory: the bank lends you money, your savings and your name come along, and the people from the workshop can take jobs there. They ask for less than others.',
      'Nothing here can go wrong for good. Nobody gets a wage that you owe, and the rent only takes what is there.',
    ],
    sums: [
      'You earn from whatever is smaller: what your people can make, or what customers want. So look at both before you buy something.',
      `Material costs ${percent(STARTUP_MATERIALS)} of the price, less for a product with a better margin. Then the helper keeps a share, and the rest is yours.`,
      `Before it lends for a hall, the bank wants to see savings of ${formatWholeMoney(getDeposit({ foundingLoan: STARTUP_DEPOSIT_LOAN }))} for a loan of ${formatWholeMoney(STARTUP_DEPOSIT_LOAN)}. Four times the loan takes twice the savings.`,
    ],
    list: {
      title: 'Places',
      entries: () =>
        STARTUP_PLACES.map(({ name, description, cost, rentPerMinute, hands }) => ({
          name,
          text: `${description} Room for ${hands.length} people.${cost > 0 ? ` Moving costs ${formatWholeMoney(cost)}, and the rent is ${formatMinuteRate(rentPerMinute)} ${PER_LONG}.` : ''}`,
        })),
    },
    tab: 'factory',
    related: ['startupPeople', 'startupCustomers', 'startupTools', 'ownCompany'],
  },
  startupPeople: {
    title: 'Helpers in the workshop',
    needs: 'feature:startup',
    short: 'They pick an order, finish it and take the next one. Each keeps a share of the price instead of a wage.',
    more: ['Every game has other people. With each order they get better, quickly at first. More skill means faster and better work, and a better eye for good orders.'],
    sums: [
      `At skill 99 someone works ${percent(STARTUP_SKILL_SPEED)} faster than a beginner.`,
      `Work that is not good enough still brings ${percent(STARTUP_POOR_PAY)} of the price, but nobody talks about it.`,
    ],
    list: {
      title: 'Who could help',
      entries: () => HELPER_TYPES.map(({ id, story }) => ({ name: id.charAt(0).toUpperCase() + id.slice(1), text: story })),
    },
    tab: 'factory',
    related: ['startup'],
  },
  startupCustomers: {
    title: 'Customers of the workshop',
    needs: 'feature:startup',
    short: 'Choose whom you work for. Some order a lot, some pay well, and some look very closely. You can change it at any time.',
    sums: [
      'Good work gets around: each good order makes you known to a part of those who do not know you yet.',
      'With too few customers, those who order more pay off. With too many, those who pay more do, if your work is good enough for them.',
      'After a move old customers stay, but there are many more people around who do not know you yet.',
    ],
    list: describe('Who buys', STARTUP_CUSTOMERS),
    tab: 'factory',
    related: ['startup'],
  },
  startupTools: {
    title: 'Tools of the workshop',
    needs: 'feature:startup',
    short: 'Each is bought once. Some make everyone faster, some make the work better, and some bring customers.',
    sums: ['Several of the same kind add up: +50% and +50% make +100%.'],
    list: describe('What there is', STARTUP_TOOLS),
    tab: 'factory',
    related: ['startup'],
  },
  loan: {
    title: 'Loan of the company',
    short: 'The bank pays for the first hall. What the company cannot pay is added to the loan, so it never just stops.',
    sums: [`The interest is ${formatShareRate(LOAN_INTEREST_ANNUAL)} ${PER_LONG}.`],
    more: [
      'The bank also pays for your first building, line and manager if the cash is gone, because no factory can earn anything without them.',
      'It waives interest that the company cannot pay, so a loan never grows by itself.',
    ],
    tab: 'factory',
    page: 'money',
    related: ['ownCompany'],
  },
  orders: {
    title: 'Orders and customers',
    short: 'What customers want to buy. New lines bring some customers, and good work brings the rest over time.',
    sums: [
      `A new line reaches customers close by. The more lines you have, the fewer are left: after about ${NEARBY_LINES} lines, a new one brings half.`,
      `After that, word gets around, but only if you deliver. Below ${percent(MIN_DELIVERY)} of filled orders nobody recommends you.`,
      'Every product has only so many customers in reach.',
    ],
    tab: 'factory',
    page: 'money',
    related: ['growth', 'brand', 'quality'],
  },
  bigOrders: {
    title: 'Big orders',
    needs: 'feature:bigOrders',
    short: 'One customer wants a lot by a fixed date. A plant needs its own manager for this, who finds and picks them alone.',
    more: [
      'Whoever only covers the job of the manager gets no big orders.',
      'A floor manager can run an extra shift when an order would be late. Nobody else can.',
    ],
    sums: [
      'Only lines without other work make them, so your usual customers lose nothing.',
      `Their size follows what the plant usually sells. Whoever buys a lot wants it cheaper, so ${percent(BIG_ORDER_MARGIN[0])} to ${percent(BIG_ORDER_MARGIN[1])} of the usual margin is left.`,
      `The customer gets ${percent(BIG_ORDER_LATE_COST)} of the price back for whatever is not ready in time. Weak managers promise too much.`,
      `An extra shift adds to what the lines make: ${atSkills(SHIFT_OUTPUT)}. It costs ${percent(SHIFT_COST)} of the price in wages, and spoils mood and cleanliness.`,
    ],
    tab: 'factory',
    page: 'sales',
    related: ['orders', 'plantTeam', 'mood'],
  },
  growth: {
    title: 'How companies grow',
    short: 'Better companies win customers from others. Growing faster than the team can handle costs trust later.',
    more: ['This is the same for every company in the game, also for the ones on the stock market.'],
    sums: [
      'Quality, brand, trust and the skill of the leader win customers from rivals.',
      `How much growth a leader can handle ${PER_LONG}: ${atSkills(HANDLED_GROWTH, (value) => formatPercent(yearlyToGrowth(value), 1))}. Small companies can take more.`,
      'Anything above that is strain. Trust falls with a delay, and with it customers and profit. So growth that is too fast looks great at first.',
    ],
    related: ['prices', 'quality', 'brand'],
  },
  sites: {
    title: 'Sites and lines',
    short: 'A line makes the goods, and a site is the place for lines. You need a permit before you can build.',
    sums: ['A line costs about what it earns in 20 to 30 minutes while it is busy. That is before wages of managers and other costs, so the first ones take longer.'],
    more: ['A larger permit leaves more room to grow and is cheaper for its space, but the land costs more while little stands on it.'],
    list: {
      title: 'Sizes',
      entries: () =>
        SITE_TIERS.map(({ name, area, cost, permitDays, sectionDays, upkeepAnnual }) => ({
          name,
          text: `Up to ${formatArea(area)}. All of it costs ${formatWholeMoney(cost)}, with an upkeep of ${formatRate(upkeepAnnual)} ${PER_LONG}. The permit takes about ${formatDays(permitDays)}, and each ${formatArea(SECTION_AREA)} ${formatDays(sectionDays)}.`,
        })),
    },
    tab: 'factory',
    page: 'sites',
    related: ['extension', 'regions', 'siteUpgrades', 'buildingMaterials', 'pace'],
  },
  handledLines: {
    title: 'Lines that a plant runs well',
    short: 'It depends on the level and skill of whoever leads the plant. With more lines, everyone there gets less done.',
    sums: [
      `By level, with a skill of 30: ${LINES_BY_LEVEL.map(([level, lines]) => `level ${level} runs ${lines}`).join(', ')}. A higher skill adds up to ${percent((LINES_BY_SKILL.at(-1)?.[1] ?? 1) - 1)}.`,
      `With twice as many lines, people get about ${percent(1 - 2 ** -OVERLOAD_WORK)} less done, and never less than ${percent(OVERLOAD_LEAST)} of the usual work.`,
      'Someone who leads several plants shares their time between them.',
      `The manager of the main plant, or the leader of a region, guides the other plants there: ${PLANTS_BY_LEVEL.map(([level, plants]) => `${plants} at level ${level}`).join(', ')}. The oldest come first, and one with fewer than ${GUIDED_LINES} lines takes less time. A plant that nobody has time for runs only ${percent(LEAST_GUIDANCE)} of what its manager could.`,
    ],
    more: ['Levels come from time at work, so a good manager is worth more and more. Another plant with a manager of its own is the other way to grow, and a region with its own leader the next one.'],
    tab: 'factory',
    page: 'sites',
    needs: 'feature:handledLines',
    related: ['plantTeam', 'sites', 'regionRoom'],
  },
  regionRoom: {
    title: 'Price of a line',
    short: 'The first lines in a region have the usual price. After that, each further one costs more. Another region starts at the usual price again.',
    sums: [
      `A region has room for lines worth ${REGION_ROOM_LOANS} times what the bank lent you for the start, at their usual price. With twice as many, the next one costs twice as much.`,
      'The price is rounded up to a nice number, so it goes up in steps.',
    ],
    more: ['Lines that you have already stay as they are. Power, space and good hands get scarce where one company builds a lot.'],
    tab: 'factory',
    page: 'sites',
    needs: 'feature:regionRoom',
    related: ['sites', 'regions', 'extension'],
  },
  extension: {
    title: 'Building in steps',
    short: `A site grows by ${formatArea(SECTION_AREA)} at a time. Each part opens as soon as it is finished, and lines can go in at once.`,
    more: [
      'The first building is large enough for one line, however large that is.',
      'You can order as much as you like at once. The crews of a site build one part after the other.',
      'The manager of your main plant can order lines and buildings for you, if you allow money for it under "Regions and new sites".',
      'Empty space costs upkeep and brings nothing. Too little space makes customers wait.',
    ],
    sums: [
      `Each order also pays for cranes and crews, as much as ${percent(SECTION_SETUP)} of one part. So one large order is cheaper than many small ones, but the money is gone at once.`,
      `The land is ${percent(LAND_UPKEEP)} of the upkeep of a full site, from the first building on.`,
      'The profit is for lines that are all busy. New ones first have to win their customers.',
      'New parts get the upgrades of the site too, and cost more for it.',
    ],
    tab: 'factory',
    page: 'sites',
    related: ['sites', 'crews', 'orders', 'buildingMaterials'],
  },
  savings: {
    title: 'Savings list',
    needs: 'feature:savings',
    short: 'Things you want to buy. Staff never spend the money for them, and you can let each be bought by itself.',
    more: [
      'Press "Save for this" next to anything you want to buy. The trading firm and your company each have a list, at the top of every tab.',
      'The first thing gets its money first, and you can move or delete each one. What is done or no longer possible leaves the list by itself.',
      'Wages and other running costs may still use the money, and so may you.',
      'Traders go on with all of the money until your firm could pay for a thing with its cash and shares. Only then they leave the money alone.',
      'Traders, rules, leaders, managers and officers get a part of what is left. It is a limit and never a target. Together they can never use more than what is left.',
    ],
    sums: [
      'It counts what everything costs right now, so the sum moves with the prices.',
      'Staff may use your cash without the list and without the amount that you always keep.',
    ],
    tab: 'overview',
    related: ['regions', 'extension'],
  },
  crews: {
    title: 'A second crew',
    needs: 'feature:extraCrews',
    short: 'Two crews need half the time for the same order, but stand in each other’s way. So it costs more.',
    more: [
      'It is worth it when customers wait and each line earns a lot. While nobody waits, it is wasted money.',
      'You pick it for each order. Work that has been ordered before is not affected.',
    ],
    sums: CREW_OPTIONS.map(
      ({ crews, priceMult }) => `${crews} ${crews === 1 ? 'crew' : 'crews'}: ${percent(1 / crews)} of the time for ${percent(priceMult)} of the price.`,
    ),
    tab: 'factory',
    page: 'sites',
    related: ['extension', 'buildingMaterials'],
  },
  buildingMaterials: {
    title: 'Building materials',
    needs: 'feature:construction',
    short: 'New sites and their upgrades are built from materials at the price of the moment. Nothing ever stops a building.',
    more: ['A good time to build is when few others do. The market tells you with low prices.'],
    sums: [
      `Materials are ${percent(BUILDING_MATERIALS.reduce((sum, { share }) => sum + share, 0))} of the usual price. The rest is land and work, which never changes.`,
      `If there were twice as many buyers as materials, the work would take ${percent(SCARCITY_DELAY)} longer.`,
      `What you or a subsidiary make costs you ${percent(OWN_MATERIALS_PRICE)} of the market price, and you never wait for it.`,
    ],
    list: {
      title: 'What a site is built from',
      entries: () =>
        BUILDING_MATERIALS.map(({ goodId, share }) => ({ name: getGoodName(goodId), text: `${percent(share)} of the usual price.` })),
    },
    tab: 'factory',
    page: 'regions',
    related: ['sites', 'materials', 'supplier'],
  },
  pace: {
    title: 'Pace of the lines',
    short: 'How fast the lines run. The floor manager sets it. Faster lines wear out sooner and spoil the mood.',
    tab: 'factory',
    page: 'money',
    related: ['sites', 'mood', 'plantTeam'],
  },
  siteUpgrades: {
    title: 'Site upgrades',
    short: 'Extras for one site. Each helps in some factories and is not worth it in others.',
    list: describe('All upgrades', SITE_UPGRADES, 'siteUpgrade'),
    tab: 'factory',
    page: 'sites',
    related: ['sites', 'mood'],
  },
  products: {
    title: 'Products',
    short: 'Some companies can make several products. Each has its own customers and rivals, and each site makes one.',
    sums: [
      'When buyers want more than all makers sell, everyone gets more orders and a better price. Then more makers come, until it is crowded.',
      `Your first line of a new product starts with ${percent(BRANCH_HEAD_START)} of what you know already.`,
      `Changing a site to another product costs ${percent(RETOOL_COST)} of the price of its lines, and they stand still meanwhile.`,
    ],
    tab: 'factory',
    page: 'sales',
    related: ['orders', 'quality'],
  },
  regions: {
    title: 'Regions and their leaders',
    short: 'Every region has a good and a bad side. Outside your home region a leader runs the plants for you.',
    more: [
      `You pick the leader. Every ${formatDays(LEADER_REVIEW_DAYS)} they look for people for vacant jobs, and they decide by their own taste too.`,
      'A leader is worth the wage with large plants, but not with small ones.',
    ],
    list: describe('All regions', REGIONS),
    tab: 'factory',
    page: 'regions',
    related: ['sites', 'wishes', 'plantTeam', 'decisions'],
  },
  wishes: {
    title: 'What you ask for',
    needs: 'feature:wishes',
    short: 'You can ask the leader of a region for something. They keep their own mind, but the more they trust you, the more it counts.',
    sums: [
      'Their character and your wish both pull at every choice. A much better option still wins.',
      `In each direction they add at most ${percent(LEANING_STRENGTH)} of what is at stake. Your wish counts only as far as they trust you.`,
      'Trust grows if the wish suits them, or if you let them decide. It falls if the wish goes against their nature, or if you change your mind all the time.',
    ],
    list: describe('What you can ask for', WISHES),
    tab: 'factory',
    page: 'regions',
    related: ['regions', 'decisions'],
  },
  plantTeam: {
    title: 'People of a factory',
    short: 'Every job makes one thing better. If nobody has it, someone else does it on the side, and worse.',
    sums: [
      `A manager does a vacant job with ${percent(SIDE_JOB_SKILL)} of their skill. Someone from another plant has ${percent(AWAY_SKILL)}, and less with each further plant.`,
      `Work done under a manager, where 100% is normal: ${atSkills(LEADERSHIP)}.`,
      'Good people cost a lot, so they pay off in large plants.',
    ],
    list: describe('The jobs', KEY_POSTS, 'job'),
    tab: 'team',
    page: 'people',
    related: ['workers', 'skillTree', 'regions'],
  },
  jobEffects: {
    title: 'What someone changes',
    needs: 'feature:ownCompany',
    short: 'Your company as it is, compared with the same one if nobody had this job. Then whoever is next in line would do it.',
    sums: [
      'Both sides use the normal rules, so skill, learned steps and the perks you know of all count.',
      'The money is what the work brings before the wage. Growth that is possible now counts too.',
      'Research and courses pay off later. Until then you only see what they change.',
    ],
    tab: 'team',
    page: 'people',
    related: ['plantTeam', 'skillTree', 'teamwork'],
  },
  workers: {
    title: 'Workers and training',
    short: 'Your managers hire and fire them. Trained workers get more done than they cost more.',
    list: {
      title: 'From new to best',
      entries: () =>
        WORKER_TIERS.map(({ name, output, wage }) => ({
          name,
          text: `Does ${formatPercent(output, 0)} of the work of a new worker, for ${formatPercent(wage, 0)} of the wage.`,
        })),
    },
    tab: 'team',
    page: 'workers',
    related: ['plantTeam', 'mood', 'talents'],
  },
  talents: {
    title: 'Talents among the workers',
    needs: 'task:findTalent',
    short: 'A training officer who gives courses can find a worker who is made for a job in your team.',
    more: [
      `They wait with the other candidates for that job. Only ${TALENT_ROOM} can wait at once, and a new one takes the place of the oldest.`,
      'You know all their perks, because everyone has seen them at work.',
    ],
    sums: [
      'The better the officer and the more workers there are, the sooner someone is found. It takes a training budget.',
      `${TALENT_PICKS} people stand out at the same time. A good officer picks the best of them, by skill and perks.`,
      `They ask for ${percent(TALENT_WAGE)} of the usual wage for their skill.`,
    ],
    tab: 'team',
    page: 'people',
    related: ['workers', 'plantTeam', 'perks'],
  },
  mood: {
    title: 'Mood of the workers',
    short: 'Happy workers get more done and stay longer. Those who quit take their training with them.',
    sums: [
      `In the best mood people do ${percent(WORK_FROM_MOOD)} more than in the worst.`,
      'All reasons are added up. The mood then moves there slowly.',
    ],
    list: {
      title: 'What moves it',
      entries: getMoodNotes,
    },
    tab: 'factory',
    page: 'work',
    related: ['factoryCleanliness', 'siteUpgrades', 'workers'],
  },
  factoryCleanliness: {
    title: 'Clean factory',
    short: 'Lines make dirt. It costs output, upkeep and good mood. The hiring manager takes care of the cleaners.',
    tab: 'factory',
    page: 'work',
    related: ['mood', 'plantTeam'],
  },
  shipping: {
    title: 'Shipping and trucks',
    short: 'Your goods need trucks. The logistics officer signs contracts, and may buy own trucks if you allow it.',
    sums: [
      `Without a contract a truck costs ${percent(SPOT_FREIGHT_PRICE)} of the normal price. A contract fixes the price, but is paid even if the trucks stand still.`,
      `An own truck costs ${formatWholeMoney(TRUCK_PRICE)}, lasts about ${formatYears(TRUCK_LIFE_YEARS)} and is cheaper to run. The yard costs ${formatRate(TRUCK_YARD_ANNUAL)} ${PER_LONG}, however few there are.`,
      `With ${LOGISTICS_FIRM_TRUCKS} own trucks you can found a logistics firm that also ships for others.`,
    ],
    list: {
      title: 'Contracts',
      entries: () =>
        onlyOn('freightOffer', FREIGHT_OFFERS).map(({ name, days, price }) => ({
          name,
          text: `${formatDays(days)}, for ${formatPercent(price, 0)} of the price of transport on the day you sign.`,
        })),
    },
    tab: 'factory',
    page: 'work',
    related: ['plantTeam', 'subsidiaries'],
  },
  quality: {
    title: 'Quality and research',
    short: 'Better products win customers from rivals. Research raises your level, and so do better parts.',
    sums: [
      `Your level is the lowest of two things: what you know, and your worst important part plus ${QUALITY_STEP}.`,
      `Each level costs more than the one before. What others know already is cheaper, down to ${percent(RESEARCH_CATCH_UP)} of the price.`,
      `What research gets out of its money, where 100% is normal: ${atSkills(RESEARCH_SPEED)}.`,
      'Only the difference to your rivals counts. If everyone gets better, nobody sells more.',
    ],
    related: ['orders', 'brand', 'supplier'],
  },
  brand: {
    title: 'Brand and reputation of a company',
    needs: 'feature:brands',
    short: 'How well customers like the name. Makers of end products have a brand, and suppliers have a reputation.',
    sums: [
      'The level moves slowly to what the company deserves: quality, filled orders, trust, and marketing for a brand. A good name is lost faster than it is won.',
      'Compared with rivals, a stronger brand wins customers and allows higher prices.',
      'A good reputation brings new customers sooner.',
      'Marketing works well for good products, and hardly for poor ones.',
    ],
    tab: 'factory',
    page: 'sales',
    related: ['quality', 'orders'],
  },
  goingPublic: {
    title: 'Going public',
    short: 'You sell a part of your company to investors. The money goes to the company, and the stock can be traded.',
    sums: [
      `First it has to earn ${formatShareRate(LISTING_PROFIT_OF_LOAN, 0)} of its founding loan ${PER_LONG}.`,
      `You can sell ${FLOAT_OPTIONS.map(percent).join(', ')}. The banks keep ${percent(LISTING_FEE)} of the money.`,
      'If your firm holds many shares, the name gets around and brings the company some more orders.',
    ],
    tab: 'factory',
    page: 'money',
    related: ['prices', 'scarcity', 'ownCompany'],
  },
  subsidiaries: {
    title: 'Subsidiaries',
    needs: 'feature:subsidiaries',
    short: 'Companies that belong to yours. You pick the CEO, and the CEO does the rest.',
    more: ['You can take over companies that make your parts, or the same product as you. Your company pays, not your firm.'],
    sums: [
      `A takeover costs ${percent(TAKEOVER_PREMIUM - 1)} more than the owners ask. For a stock you also pay for every share becoming rarer.`,
      'What they earn counts as profit of your company.',
    ],
    tab: 'subsidiaries',
    related: ['ceo', 'supplier', 'extraMoney'],
  },
  ceo: {
    title: 'CEO',
    needs: 'feature:subsidiaries',
    short: 'Runs a subsidiary and picks its team. The only person there that you choose and teach.',
    sums: [
      `Every ${formatDays(TEAM_REVIEW_DAYS)} the CEO looks at the team and at people who want a job. Better CEOs pick better people.`,
      'A bold CEO grows faster, and sometimes too fast.',
    ],
    list: describe('The team', MANAGEMENT_POSTS, 'job'),
    tab: 'subsidiaries',
    page: 'own',
    related: ['subsidiaries', 'skillTree', 'growth'],
  },
  groupVisits: {
    title: 'Help inside your group',
    needs: 'feature:groupVisits',
    short: 'Heads of a subsidiary now and then help another of your companies, each in a way that nobody else can.',
    more: [
      'They decide themselves when and where they help, yours included. Good ones go where it brings the most.',
      'Only someone who has the job can do it. A CEO who does it on the side never travels.',
    ],
    sums: [
      `A head of production takes up to ${percent(VISIT_COSTS)} off the costs.`,
      `With a head of staff a company can take up to ${percent(VISIT_GROWTH)} more growth without trouble.`,
      `With a head of research, research is up to ${percent(VISIT_RESEARCH)} faster.`,
      `A visit lasts ${formatDays(VISIT_DAYS)}. How much of this they reach: ${atSkills(VISIT_SKILL, (share) => percent(share))}.`,
      'Two who show the same at once would only repeat each other, so only one of each kind visits a company.',
    ],
    tab: 'subsidiaries',
    page: 'own',
    related: ['subsidiaries', 'ceo', 'growth'],
  },
  supplier: {
    title: 'Own suppliers',
    needs: 'feature:subsidiaries',
    short: 'A subsidiary that makes your parts can deliver them cheaper. A bad CEO makes them dearer.',
    sums: [
      `What you save: ${atSkills(SUPPLY_SAVING, change)}. It is the skill of its CEO that counts.`,
      'But you then depend on its quality. You can go back to the open market at any time.',
    ],
    tab: 'subsidiaries',
    page: 'own',
    related: ['quality', 'ceo'],
  },
  extraMoney: {
    title: 'Extra money',
    needs: 'feature:subsidiaries',
    short: 'A gift from your company to a subsidiary. The CEO decides what to do with it.',
    sums: [
      `The CEO spends it every ${formatDays(EXTRA_MONEY_DAYS)}: on courses, on research, or just to show off.`,
      `The part that does some good: ${atSkills(MONEY_WELL_SPENT)}.`,
    ],
    tab: 'subsidiaries',
    page: 'own',
    related: ['ceo', 'quality'],
  },
  materials: {
    title: 'Raw materials and parts',
    needs: 'feature:materials',
    short: 'What your products are made of. A contract fixes a price, and an own mine earns when it rises.',
    sums: [
      `A contract lasts ${formatDays(CONTRACT_DAYS)}. It is a bet: good if the price rises, bad if it falls.`,
      `If the price is unusual when you sign, the contract holds ${percent(CONTRACT_PRICE_WEIGHT)} of the difference, plus a small margin.`,
    ],
    tab: 'materials',
    related: ['mines', 'contractRule'],
  },
  contractRule: {
    title: 'Contracts by themselves',
    needs: 'feature:materials',
    short: 'Signs a contract for each material as soon as the fixed price is low enough.',
    more: [
      'You can still sign by hand at any time.',
      'It always takes the cheapest supplier, which is often a small one.',
    ],
    sums: [
      `It starts at ${USUAL_CONTRACT_LIMIT}% of the normal price. An unusual price passes, so it is best to sign while a material is cheap. Less waits for bargains, and more buys safety from rising prices.`,
      'What contracts have saved compares the fixed price with the real price all the time.',
    ],
    tab: 'materials',
    page: 'needs',
    related: ['materials'],
  },
  mines: {
    title: 'Mines and farms',
    needs: 'feature:materials',
    short: 'A subsidiary that gets raw materials from the ground. Most run empty one day, and are then worth nothing.',
    sums: [
      'It earns more when its material is dear.',
      `The best places go first, so each further one of a kind costs ${percent(MINE_COST_RISE)} more than the first.`,
    ],
    list: describe('All kinds', MINES, 'mine'),
    tab: 'materials',
    page: 'mines',
    related: ['materials', 'subsidiaries'],
  },
} satisfies Record<string, Topic>
