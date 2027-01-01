import { formatDays, formatWholeMoney, formatShareRate, PER_LONG } from '../components/format'
import {
  CHIEF_GAIN_SHARE,
  CHIEF_REVIEW_DAYS,
  CIRCLE_REPUTATION,
  CIRCLE_ROOM,
  CLIENT_AWAY_MOST,
  CLIENT_DISAPPOINTED_DAYS,
  CLIENT_MONEY_PER_REPUTATION,
  CLIENT_REPUTATION_MOST,
  TRUST_GAIN,
  TRUST_LOSS,
  WEALTH_FIRST,
  WEALTH_MOST,
  EQUIPMENT_RESALE_SHARE,
  FIND_OPEN_DAYS,
  FUND_MANAGEMENT_FEE,
  FUND_MIN_FIRM_WORTH,
  FUND_PERFORMANCE_FEE,
  GEM_FIRM_SHARE,
  GEM_TALK_DAYS,
  GEM_TRADER_SHARE,
  FUND_QUARTER_DAYS,
  MAX_STAKE_OF_WORTH,
  OFFICE_REFUND_SHARE,
  RANK_LEAD,
  RANK_ROUND_DAYS,
  RANK_ROUNDS,
  VETERAN_JUDGMENT,
  VETERAN_LEVELS,
  STAKE_SALE_COST,
  ASK_OVER_PRICE,
  FOUNDER_GAIN_SHARE,
  HUNTER_DAYS,
  RIVAL_LARGEST_OFFICE,
  TEAM_COURSE_SHARE,
  TEAM_SPEND_CHOICES, TEAM_SPEND_SHARE,
  TEAM_TAKE_TRUST,
} from '../data/config'
import { CLIENT_TYPES } from '../data/clients'
import { CLIENT_NATURES, CLIENT_PROMISES } from '../data/regulars'
import { getCircleRoom } from '../engine/regulars'
import { EQUIPMENT } from '../data/equipment'
import { FIRM_MILESTONES, FIRM_STAGES } from '../data/firmStages'
import { OFFICES, OFFICE_TIERS } from '../data/offices'
import { getReputation } from '../engine/firmPath'
import { OTHERS_BOOK_BY_LEVEL } from '../data/skillCurves'
import { onlyOn } from '../engine/switches'
import { atLevels, percent } from './text'
import type { Topic } from './types'

/** How the trading firm grows. */
export const FIRM = {
  stages: {
    title: 'Stages of your firm',
    short: 'The long path of your firm. Each stage opens something new, and nothing you reached is ever lost.',
    sums: ['You move up as soon as all goals of the next stage are true at the same time.'],
    list: {
      title: 'All stages',
      entries: () =>
        FIRM_STAGES.map(({ name, description, opens }) => ({
          name,
          text: [description, ...opens.map((text) => `Opens: ${text}.`)].join(' '),
        })),
    },
    tab: 'firm',
    related: ['reputation', 'clients'],
  },
  reputation: {
    title: 'Reputation',
    short: 'How well known your firm is. It comes from milestones, and brings clients with more money.',
    sums: [
      'The points of all milestones that you have reached. Each counts once.',
      `Every point brings clients with ${percent(CLIENT_MONEY_PER_REPUTATION)} more money, up to ${CLIENT_REPUTATION_MOST} times as much. Because nobody can invest all of it at once, they ask for less gain on it.`,
    ],
    now: (state) => [{ label: 'Reputation', value: String(getReputation(state)) }],
    list: {
      title: 'All milestones',
      entries: () =>
        FIRM_MILESTONES.map(({ name, reputation }) => ({
          name,
          text: `${reputation} ${reputation === 1 ? 'point' : 'points'}`,
        })),
    },
    tab: 'firm',
    related: ['stages', 'clients'],
  },
  clientSupport: {
    title: 'Help for traders with clients',
    needs: 'feature:clientSupport',
    short: 'A trader who works for a client still sits in your office. Your analysts help them, and the program of your systems engineer saves them time.',
    more: [
      'An analyst divides their time between more traders then, so each of the others gets a little less.',
      'The program makes them faster, but it does not let them handle more of the money of a client.',
      'No money crosses over. The result stays with the client.',
    ],
    tab: 'firm',
    related: ['clients', 'traderProgram', 'advice'],
  },
  clients: {
    title: 'Clients',
    needs: 'feature:clients',
    short: 'They lend you money for one trader to invest. If the trader does what they want, they pay you.',
    more: [
      'You pick the trader, and nothing else until the end. That trader does not trade for your firm in the meantime.',
      'A loss is the loss of the client, not yours. But without a gain there is no pay.',
      'If the market falls and your trader loses less, the client does not pay, but thanks you and tells others.',
      'A trader only invests what they handle well, and the rest stays safe. Overconfident ones invest all of it and make more mistakes.',
    ],
    sums: [
      'They look at what your best trader handles well, and bring some part or several times of it.',
      `After a disappointed client the next one takes ${formatDays(CLIENT_DISAPPOINTED_DAYS)} longer to come.`,
    ],
    list: {
      title: 'Who comes',
      entries: () => onlyOn('client', CLIENT_TYPES).map(({ name, description }) => ({ name, text: description })),
    },
    tab: 'firm',
    page: 'clients',
    related: ['regulars', 'promise', 'reputation', 'trader', 'clientManager'],
  },
  regulars: {
    title: 'Clients who come back',
    needs: 'feature:regulars',
    short: 'A happy client remembers you and returns with more money and higher hopes. The same trader goes by themselves.',
    more: [
      'You say for each of them who goes and what you promise, or that they wait for you. Whatever you change counts from the next time.',
      'Before they come back, they compare what you made of their money with the index fund and with a bank. The more they trust you, the more you have to get wrong before they leave.',
      `Whoever went elsewhere ${CLIENT_AWAY_MOST} times in a row is gone for good.`,
      'A client who gets no answer is not angry, and asks again later.',
      'Everyone is different. Who suits you depends on your traders.',
    ],
    sums: [
      `A good result brings ${percent(TRUST_GAIN)} of the trust that is missing, and a bad one costs ${percent(TRUST_LOSS)} of what is there.`,
      `They bring ${percent(WEALTH_FIRST)} of all they have at first, and up to ${percent(WEALTH_MOST)} with full trust. It is never much more than their trader handles well, so a better trader brings more of it.`,
      'Good results become normal for them. Next time they want more, and pay more for it. A bad result brings them back to earth.',
      `You can look after ${CIRCLE_ROOM} of them, one more for every ${CIRCLE_REPUTATION} points of reputation, and a few more with a client manager. Small clients need less care, so there is room for more of them.`,
    ],
    now: (state) => [{ label: 'Clients who come back', value: `${state.clients.known.length} of ${getCircleRoom(state)}` }],
    list: {
      title: 'What they are like',
      entries: () => CLIENT_NATURES.map(({ name, description }) => ({ name, text: description })),
    },
    tab: 'firm',
    page: 'clients',
    related: ['clients', 'promise', 'clientManager'],
  },
  promise: {
    title: 'Promise',
    needs: 'feature:regulars',
    short: 'What you tell a client to expect. A larger promise pays more and is harder to keep.',
    more: [
      'Compare what the client wants with what the trader should make of the money. If the trader is well above it, a large promise pays. If it is close, a small one is safer.',
      'What a trader should make is a range, because luck counts too. About two of three results are within it.',
    ],
    list: {
      title: 'What you can say',
      entries: () => CLIENT_PROMISES.map(({ name, ask, pay, trust }) => ({ name, text: `${percent(ask)} of the usual wish, ${percent(pay)} of the pay, ${percent(trust)} of the change in trust` })),
    },
    tab: 'firm',
    page: 'clients',
    related: ['clients', 'regulars'],
  },
  office: {
    title: 'Office',
    short: 'Its size sets how many people and how much gear fit in. A larger one costs more rent.',
    sums: [`If you move to a smaller one, you get ${percent(OFFICE_REFUND_SHARE)} of the price of the old one back.`],
    list: {
      title: 'All offices',
      entries: () =>
        OFFICES.map(({ name, staffSlots, equipmentSlots, rentPerMinute }) => ({
          name,
          text: `${staffSlots} seats, ${equipmentSlots} slots for gear, ${formatWholeMoney(rentPerMinute)} rent ${PER_LONG}`,
        })),
    },
    tab: 'office',
    related: ['officeChoices', 'gear', 'runningCosts', 'cleanliness'],
  },
  officeChoices: {
    title: 'Offices beside the road',
    needs: 'feature:officeChoices',
    short: 'Next to most offices there is another one at the same price that is better at one thing and worse at another.',
    more: [
      'You always choose between the next office, a different one of your own step, and the way back down.',
      'One of them is a bridge: it stands between two steps that are far apart, so that there is something to save for on the way.',
    ],
    sums: [
      `If you change to an office of the same step, ${percent(OFFICE_REFUND_SHARE)} of the price of the old one is taken off.`,
      'Gear that finds no slot goes to storage. If the new office has fewer seats than your team needs, you cannot move.',
    ],
    tab: 'office',
    related: ['office', 'gear', 'rooms'],
  },
  gear: {
    title: 'Gear',
    needs: 'feature:equipment',
    short: 'Equipment that helps the whole firm. It only works while it stands in the office, and takes slots there.',
    sums: [
      'Each level shows its full effect, not what it adds to the one before.',
      `In storage it does nothing and costs nothing. Selling returns ${percent(EQUIPMENT_RESALE_SHARE)} of what you paid.`,
    ],
    tab: 'office',
    related: ['gearShopping', 'gearKinds', 'bonuses', 'office'],
  },
  gearShopping: {
    title: 'Buying gear by itself',
    needs: 'feature:gearShopping',
    short: 'Your firm buys gear and its next levels without asking you, up to an amount that you set.',
    more: [
      'You say what comes first. It is only a wish, so something much better still wins.',
      'An office manager picks what does the most for its price. Without one your firm often picks something worse.',
      'It never picks a direction for an item, because that depends on your people. Once you did, it buys the next levels of it.',
      'It only uses free cash. What is on your savings list, and what you always keep, stays.',
    ],
    tab: 'office',
    page: 'gear',
    related: ['gear', 'gearKinds', 'officeManager', 'savings'],
  },
  gearKinds: {
    title: 'Directions of gear',
    needs: 'feature:gearKinds',
    short: 'After its common levels each item goes one of two ways. You can only have one, and each gives something up.',
    more: [
      'Which one is better depends on your people. Beginners need to learn, and experts want to handle more money. A tired team needs rest first.',
      `You can go another way later. You get ${percent(EQUIPMENT_RESALE_SHARE)} of what the direction cost, and pay for the new one from its first level.`,
    ],
    list: {
      title: 'All directions',
      entries: () =>
        onlyOn('equipment', EQUIPMENT).flatMap(({ name: item, kinds = [] }) =>
          kinds.map(({ name, description }) => ({ name: `${item}: ${name}`, text: description })),
        ),
    },
    tab: 'office',
    page: 'gear',
    related: ['gear', 'office'],
  },
  fund: {
    title: 'Hedge fund',
    needs: 'feature:hedgeFund',
    short: 'Your traders invest the money of others. The investors carry the losses, and your firm earns fees.',
    more: [
      `Investors trust you once your firm is worth ${formatWholeMoney(FUND_MIN_FIRM_WORTH)}. At first they bring as much as all your traders together could handle for them.`,
      `An experienced trader handles more money here than in the firm: ${atLevels(OTHERS_BOOK_BY_LEVEL)}. But a good trader in the fund is missing at your own desk.`,
    ],
    sums: [
      `You get ${formatShareRate(FUND_MANAGEMENT_FEE)} of the money ${PER_LONG}, and ${percent(FUND_PERFORMANCE_FEE)} of all gains above the best value so far.`,
      'So after a loss you earn nothing from gains until the loss is made up.',
    ],
    tab: 'firm',
    page: 'fund',
    related: ['investors', 'budget'],
  },
  rivalStance: {
    title: 'How the neighbour reads the times',
    short: 'The founder next door holds back when money is dear, and a very rich firm moves further up.',
    more: [
      'Before each look at the firm, the founder chooses to be careful, as usual or bold. Dear money and crowded stocks speak for care. A better founder is more often right, and their nature pulls too.',
      'Careful: their traders invest less, they buy less and want more cash before they hire. They never see what you own.',
    ],
    needs: 'feature:rivalStance',
    tab: 'firm',
    page: 'rivals',
    related: ['rivals'],
  },
  rivals: {
    title: 'The firm next door',
    needs: 'feature:rivals',
    short: 'Another small trading firm that its founder runs alone, by the same rules as yours.',
    more: [
      'It starts together with you, with as much money and the same first office. Its people learn, study, trade and get tired like yours, on the same stock market. When they buy or sell a lot of a small stock, the price moves for you as well.',
      'The founder meets people of their own. Those whom you did not take, or let go, may start there too, and keep what they have learned. The founder never tries to take your people away.',
      'You can ask somebody to come over. They look at the size of both firms, at how the founder leads and at how happy they are, and whoever you did not take before has not forgotten it.',
      'A founder without money gives up. Everybody there then looks for a job, and later somebody else opens a new firm.',
    ],
    sums: [
      `The founder looks at the firm every ${formatDays(CHIEF_REVIEW_DAYS)} and does one thing: fill a seat, move, buy something, pay for a course or compare somebody with other people.`,
      `The founder lives on ${percent(FOUNDER_GAIN_SHARE)} of all gains above the best result so far, which you never have to pay.`,
      `They want to know everybody by name, so the ${OFFICE_TIERS.find(({ id }) => id === RIVAL_LARGEST_OFFICE)?.name ?? 'office'} is usually the largest office they move into. Only a very rich firm goes further.`,
      'When money is dear or their stocks are crowded, a founder may turn careful: their traders invest less and they buy less for a while.',
      `Asking somebody over costs ${ASK_OVER_PRICE} times as much as hiring the same person without a job, and only if they come.`,
      `Whoever loses a job looks for a new one for ${formatDays(HUNTER_DAYS)}. You find them under Hire.`,
    ],
    tab: 'firm',
    page: 'rivals',
    related: ['teams', 'potential', 'decisions'],
  },
  teams: {
    title: 'Extra teams',
    needs: 'feature:teams',
    short: 'A trading team that its chief runs alone. You pick the chief, the money and one wish.',
    more: [
      'A desk leader is the chief, or a trader or analyst who changes the job. The better they are, the better they judge whom to hire, whom to teach and whom to let go. Their character pulls at each choice, and so does your wish, as far as they trust you.',
      'Other firms ask good people, too. A good chief and good spirits keep them. A star who thinks about an offer still has time to come to your main team instead.',
      'Anybody can grow into a star there. You can take people into your main team, and give people to the chief.',
    ],
    sums: [
      `The chief looks at the team every ${formatDays(CHIEF_REVIEW_DAYS)} and does one thing: fill a seat, compare somebody with other people, or pay for a course.`,
      `One person may cost ${percent(TEAM_SPEND_SHARE)} of the money of the team at most, and one course ${percent(TEAM_COURSE_SHARE)}.`,
      `The team pays its own wages and rent. The chief keeps ${percent(CHIEF_GAIN_SHARE)} of gains above the best result so far.`,
      `Taking somebody away costs ${percent(TEAM_TAKE_TRUST)} of trust.`,
    ],
    tab: 'staff',
    page: 'teams',
    related: ['teamHiring', 'wishes', 'deskLeader', 'veteranChiefs', 'teamRanking'],
  },
  teamHiring: {
    title: 'Hiring for an extra team',
    needs: 'feature:teamHiring',
    short: 'The chief hires alone. You can set limits, take over the hiring, or add somebody yourself.',
    more: [
      'On the page Hire you can send a trader or analyst straight into a team. They need no seat in your main office.',
      'The chief decides about them from then on, unless only you hire. Then the chief leads and teaches, and nobody loses the seat.',
      'A chief can go back to your main team, or change places with the chief of another team. Trust has to grow again there.',
    ],
    sums: [
      `One person may cost ${TEAM_SPEND_CHOICES.map((share) => percent(share)).join(', ')} of the money of the team. ${percent(TEAM_SPEND_SHARE)} is usual.`,
      'If you hire, the team pays with its own cash first, and your firm adds what is missing.',
      'If you allow fewer people than work there, nobody has to go. The chief only fills no more seats.',
    ],
    tab: 'staff',
    page: 'teams',
    related: ['teams', 'recruits', 'veteranChiefs'],
  },
  teamRanking: {
    title: 'Ranking of the teams',
    needs: 'feature:teamRanking',
    short: 'Shows which team earns the most for each of its people, your main team included.',
    more: [
      'The same rule holds for all of them, so a small team can beat a large one. It only shows who does well: nobody gets anything for it.',
      'A team that falls behind may have a weak chief, lots of beginners, or too little money to work with.',
      'You read in the news when one team passes another.',
    ],
    sums: [
      `A round takes ${formatDays(RANK_ROUND_DAYS)}. The average of the last ${RANK_ROUNDS} counts, so one lucky round changes little.`,
      'Counted is what the shares earned, sold or not, for each trader and analyst of the team. Wages and rent are left out, because your main team also pays for the office.',
      `To pass another team, one has to be ${percent(RANK_LEAD)} better.`,
    ],
    tab: 'staff',
    page: 'teams',
    related: ['teams', 'depot'],
  },
  veteranChiefs: {
    title: 'Traders who become chiefs',
    needs: 'feature:veteranChiefs',
    short: 'Traders and analysts of any team can become the chief of an extra team.',
    more: [
      'Leading is a talent of its own. The best trader may be a poor chief, and a mediocre one a great one. The longer they work for you, and the better your HR manager, the better you know.',
      'You lose them at the old desk, so a great trader costs you more than a mediocre one. Some would love to lead, and others would rather not and are in a worse mood.',
      'Nothing is lost: when another chief takes over, they go back to the old job as they left it. If they lead again, they go on where they stopped.',
      'A team without a chief asks one of its own to step up after a while. You can still pick somebody else.',
    ],
    sums: [
      `${percent(VETERAN_LEVELS)} of their levels also count as a chief, and all those skill points can be spent on leading.`,
      `They judge people ${percent(VETERAN_JUDGMENT)} as well as they do their old job.`,
      'Experience at work helps them lead, but talent counts more.',
    ],
    tab: 'staff',
    page: 'teams',
    related: ['teams', 'deskLeader', 'potential'],
  },
  investors: {
    title: 'What investors think',
    needs: 'feature:hedgeFund',
    short: 'Good results bring new money into the fund, and bad ones make investors leave.',
    sums: [
      `They get a report every ${formatDays(FUND_QUARTER_DAYS)}. Newer reports count more.`,
      'They look at your return after fees, and at how it compares with the index fund.',
      'They never bring more than your traders in the fund can handle.',
    ],
    tab: 'firm',
    page: 'fund',
    related: ['fund'],
  },
  gems: {
    title: 'Hidden gems',
    needs: 'feature:hiddenGems',
    short: 'Small companies that are not on the stock market. Your analysts find them, and your traders decide whether to buy a part.',
    more: [
      `The analyst tells one trader after the other about it, a new one every ${formatDays(GEM_TALK_DAYS)}. The owners wait ${formatDays(FIND_OPEN_DAYS)}.`,
      'Each trader does their own sums. Whoever likes small companies or takes risks hears of it sooner or says yes more easily. Nobody is kept from it.',
      'The trader who bought a part looks after it and decides when to sell. If the company goes public, the part turns into normal shares of that trader.',
      'You decide who works for you and how much money each trader may invest. A trader who follows a single stock has no time for small companies.',
    ],
    sums: [
      'The analyst guesses how far the company will grow. Better analysts guess better.',
      'The trap: sales that shoot up look great, but often the team cannot keep up.',
      `At most ${percent(MAX_STAKE_OF_WORTH)} of what your firm is worth goes into one of them, and at most ${percent(GEM_FIRM_SHARE)} into all together. A trader puts in no more than ${percent(GEM_TRADER_SHARE)} of their budget, because such a part is hard to sell. Selling costs ${percent(STAKE_SALE_COST)}.`,
    ],
    tab: 'market',
    page: 'gems',
    related: ['analyst', 'growth'],
  },
} satisfies Record<string, Topic>
