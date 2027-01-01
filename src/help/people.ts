import { PROMOTIONS } from '../data/promotions'
import { ARCHETYPES_BY_ID } from '../data/staff'
import { MAX_STAT } from '../data/config'
import { LEVEL_BAND_UNLOCKS, LEVEL_GATES, MASTERY_STEP } from '../data/mastery'
import { COURSES } from '../data/courses'
import { MENTOR } from '../data/experience'
import { OPEN_DAY_DAYS, OPEN_DAY_GUESTS, RECRUIT_AD, RECRUIT_HOLD_DAYS, RECRUIT_HOLDS, RECRUIT_PINS, RECRUIT_SUPPLY, SCOUT_CHANCE } from '../data/recruits'
import { ROOMS } from '../data/rooms'
import { describeRoom } from '../engine/views/rooms'
import { formatBonus, formatDays, formatPercent, formatWholeMoney } from '../components/format'
import {
  ADVICE_BOND,
  ADVICE_REVIEW_DAYS,
  ADVICE_XP,
  BREAK_RETURN_LEVEL,
  BURNOUT_OUTPUT_LOSS,
  CALLING_ASIDE,
  CARE_DAYS,
  CARE_XP,
  CLIENT_BIG_ASK,
  CLIENT_DEAL,
  CLIENT_MEET_SPEED,
  CLIENT_PATIENCE,
  CLIENT_RARITY,
  CLIENT_REVIEW_DAYS,
  CLIENT_SIZE_PULL,
  CLIENT_TRUST_DAYS,
  CLIMATE_FULL,
  CLOSE_TEAM_SIZE,
  DEAL_HAGGLE,
  DEAL_KEEP_DAYS,
  DEAL_PART,
  DEAL_PART_BOLD,
  DEAL_REVIEW_DAYS,
  DEAL_SHARE,
  DEAL_TALKS,
  DEAL_TALK_DAYS,
  DEFAULT_BREAK_AT,
  EXPERT_BOOK_CLIMATE,
  EXPERT_FROM,
  DESK_HORIZON_DAYS,
  DESK_LEADER_REVIEW_DAYS,
  EARLY_KEEP_DAYS,
  EARLY_POINT_LEVELS,
  ENGINEER_REVIEW_DAYS,
  FIRST_PEOPLE_LIMIT,
  FOCUS_DAYS,
  FOCUS_WISH_DAYS,
  GOAL_BACKED,
  GOAL_BACKS,
  GOAL_FORGET_DAYS,
  GOAL_GROWTH,
  GOAL_MOOD,
  GOAL_PAUSE_DAYS,
  HIDDEN_TRAIT_MIN_DAYS,
  HOLD_DAYS,
  HR_REVIEW_DAYS,
  INSIGHT_FULL_DAYS,
  INTERVIEW_DAYS,
  INTERVIEW_INTERVAL_DAYS,
  INTERVIEW_SKILL_DAYS,
  INVITE_PER_PART,
  KNOWLEDGE_CONTACT_CHANCE,
  KNOWLEDGE_CONTACT_DISCOUNT,
  KNOWLEDGE_DAYS,
  KNOWLEDGE_SKILL,
  KNOWLEDGE_USE,
  LARGE_DISCOUNT,
  LATE_POINT_INTERVAL,
  LEADER_BOOK,
  LEADER_XP,
  LOSING_STREAK,
  MACHINE_FEES,
  MACHINE_ORDERS,
  MAX_SKILL,
  MIN_MORALE_OUTPUT,
  OFFICE_OUTPUT,
  OFFICE_PUSH,
  OFFICE_REST,
  OFFICE_REVIEW_DAYS,
  OUTAGE_COSTS,
  OUTAGE_DAYS,
  PEOPLE_PER_CLEANER,
  POTENTIAL_FULL_DAYS,
  POTENTIAL_TALK_DAYS,
  POTENTIAL_TALK_SKILL_DAYS,
  PROGRAM_BOOK,
  PROGRAM_DAYS,
  PROGRAM_MOOD,
  PROGRAM_SPEED,
  PROOF_SAME_DAYS,
  QUIET_TEAM_SIZE,
  REPORT_MEMORY_DAYS,
  REPORT_MIN_DAYS,
  RESEARCH_MAX_BOOST,
  RISK_REVIEW_DAYS,
  RISK_STOP_DAYS,
  RISK_STRICT_BAR,
  ROOM_NOISE_LOSS,
  ROOM_SETTLE_DAYS,
  ROOM_TIPS,
  SCOUT_INTERVAL_DAYS,
  SCOUT_SAMPLE,
  SEAT_CLOSE_DAYS,
  SEAT_LEVELS,
  SEAT_RESEARCH,
  SEAT_XP,
  SELF_CLEANING_TEAM,
  MASTER_LEVEL,
  MAX_STAFF_LEVEL,
  STAFF_XP_PER_SECOND,
  TEST_DAYS,
  TRIAL_DAYS,
  TRIAL_FEE,
  TRIAL_FROM_TEAM,
  TRIAL_INSIGHT,
  TRIAL_INVITE_CASH,
  TRIAL_WAIT_DAYS,
  TRIAL_WATCH,
  TUNE_RANGE,
  WAITED_DAYS,
  WATCH_HALF,
  WATCH_REVIEW_DAYS,
  WATCH_XP,
  WINNING_STREAK,
} from '../data/config'
import { SITUATIONS } from '../data/situations'
import { LEVEL_REWARDS, MOMENT_CHANCE } from '../data/experience'
import { ABILITIES } from '../data/abilities'
import { PERSONAL_ITEMS } from '../data/items'
import { KNOWLEDGE_RANKS } from '../data/knowledge'
import { LIFE_GOALS } from '../data/lifeGoals'
import { POTENTIAL_RANKS } from '../data/potentialRanks'
import { RARITIES } from '../data/rarities'
import { ROLES } from '../data/roles'
import { ANALYST_ARCHETYPES } from '../data/analysts'
import { TRADER_ARCHETYPES } from '../data/traders'
import { ADVICE_ATTENTION, JUDGMENT_ERROR, LEADER_ATTENTION, NOTICE_CHANCE, POTENTIAL_ERROR, RISK_LIMIT, TALENT_SPEED, TEMPTATION, WATCH_ATTENTION, HR_ATTENTION, OFFICE_ATTENTION, CLIENT_ATTENTION, DEAL_ATTENTION, ENGINEER_ATTENTION, LESSON_BY_LEVEL } from '../data/skillCurves'
import { LINE_LEVELS } from '../data/skillLines'
import { SKILL_LABELS, SKILL_NOTES } from '../data/staff'
import { SKILL_RANKS } from '../data/skillRanks'
import { STAFF_TASKS, STAFF_TYPES } from '../data/staffTypes'
import { TRAIT_RARITIES, TRAITS } from '../data/traits'
import { getRewards } from '../engine/experience'
import { getModifiers } from '../engine/modifiers'
import { getBonusViews } from '../engine/selectors'
import { getSpecialTasks, isTaskOn } from '../engine/staffTasks'
import { isOn, onlyOn } from '../engine/switches'
import type { StaffRole, StaffSkill } from '../types/game'
import { atSkills, percent } from './text'
import type { Topic } from './types'

const RARITY_WEIGHTS = Object.values(TRAIT_RARITIES).reduce((sum, { weight }) => sum + weight, 0)

const getSkills = (role: StaffRole) => ({
  title: 'Skills that count',
  entries: () =>
    ROLES[role].skills.map((skill) => ({ name: SKILL_LABELS[skill], text: SKILL_NOTES[skill] })),
})

/** What only this role can do once they have the level for it. */
const getSpecials = (role: StaffRole) =>
  getRewards(role)
    .filter(({ moment, roles }) => roles && moment?.chance === 1)
    .map(({ level, name, description }) => `${name}, from level ${level}: ${description}`)

const describeType = (id: string, { better, worse }: (typeof STAFF_TYPES)[string]): string => {
  const special = getSpecialTasks(id).filter(isTaskOn).map((task) => STAFF_TASKS[task])
  return [
    `Better at: ${better}`,
    `Worse at: ${worse}`,
    ...special.map(({ name, description, feeds }) => `${name}: ${description} Counts for ${feeds}.`),
  ].join(' ')
}

/** The people who work for the player, and how they tick. */
export const PEOPLE = {
  staffTypes: {
    title: 'Who does what',
    short: 'Every type of employee is good at something else, and most can do something that nobody else can.',
    more: [
      'When a job is empty, someone else covers the everyday part, but less well.',
      'Skill makes someone better at the job. It never decides whether they can do it at all.',
    ],
    list: {
      title: 'All types',
      entries: () =>
        Object.entries(STAFF_TYPES)
          .filter(([id]) => isOn('role', id) && isOn('job', id))
          .map(([id, type]) => ({ name: type.name, text: describeType(id, type) })),
    },
    related: ['skill'],
  },
  skill: {
    title: 'Skill',
    short: 'How good someone is, from 1 to 99. More skill makes a good choice more likely, but never certain.',
    more: ['The bright bar grows fastest. On each assignment other skills count.'],
    list: {
      title: 'All skills in the office',
      entries: () =>
        (Object.keys(SKILL_LABELS) as StaffSkill[]).map((id) => ({
          name: SKILL_LABELS[id],
          text: SKILL_NOTES[id],
        })),
    },
    related: ['decisions', 'level', 'assignment'],
  },
  stats: {
    title: 'Stats',
    short: 'What someone can really do now, and which skill, item, perk or colleague each part of it comes from.',
    more: [
      'It is one of the tabs of a person in the trading firm, and a button on their card in your company.',
      'The skill tree shows the same numbers for each step you could learn next: now, and afterwards.',
      'It only counts what you know of a person. Something they still hide changes no number until it shows.',
    ],
    sums: [
      'It starts with the bare person: their skills, at the first level, happy and rested.',
      'Then one thing after the other is added, and each line shows what that changed: level, perks, skill steps, items, morale, burnout, the office and colleagues.',
      'So all lines together are always the value above. Some bonuses are worth less after others.',
      'In your company it starts without the person, when others do the job as well as they can. Then it adds their skill and one thing after the other.',
      'Every number comes from the same rule that the game uses.',
    ],
    tab: 'staff',
    related: ['skill', 'decisions', 'skillTree', 'stacking', 'proof'],
  },
  proof: {
    title: 'Seen in real trades',
    short: 'What a skill, item or perk really changed: hypes they stayed out of, panics, rumours and trades they held on to.',
    more: [
      'It is on the stats page of a trader, for everything that changes what they fall for or how long they hold on.',
      'Skills that make them better in another way, such as larger trades, show in the numbers below it.',
    ],
    sums: [
      'At each decision the game asks what the same trader would have done with the same luck, but without this one skill, item or perk.',
      'If they would have done something else, it counts. A hype counts when nothing but the hype spoke for the trade.',
      'If they would not even have looked at it, it counts only if they would still have done it after a closer look.',
      `The same story about one asset counts once, until ${formatDays(PROOF_SAME_DAYS)} have passed without it.`,
      'If two skills would each have been enough alone, neither of them counts. So the real effect is rather larger.',
    ],
    tab: 'staff',
    related: ['stats', 'decisions'],
  },
  decisions: {
    title: 'How people decide',
    short: 'Everyone does what they believe is best. Skill decides how much they see and how well they judge it.',
    sums: [
      `First, what they notice. The chance to see each option: ${atSkills(NOTICE_CHANCE)}.`,
      `Then, what they think it is worth. A guess is usually off by ${atSkills(JUDGMENT_ERROR)}.`,
      `Then, what tempts them, such as a stock that everyone talks about. They fall for ${atSkills(TEMPTATION)}.`,
      'Some people also lean in a direction, for example toward spending less. A much better option still wins.',
      'They pick what looks best. If nothing looks better than doing nothing, they do nothing.',
    ],
    related: ['skill', 'desk'],
  },
  trader: {
    title: 'Trader',
    needs: 'role:trader',
    short: 'Buys and sells stocks for you. Nobody else in the office can.',
    more: ['Beginners often lose money. They get better with every level.'],
    sums: getSpecials('trader'),
    list: getSkills('trader'),
    tab: 'staff',
    related: ['traderTypes', 'traderBuilds', 'desk', 'style', 'budget', 'assignment'],
  },
  traderBuilds: {
    title: 'Ways to trade',
    needs: 'role:trader',
    short: 'Two traders with the same skill can work in completely different ways. Perks, items, skills and your setting add up to a way of their own.',
    more: [
      'Some wait for one great trade, some ride what rises, some buy what everyone hates, and some collect small gains all day.',
      'With the slider on their card you ask a trader to take gains early or to let them run. They lean that way and still decide alone.',
      'Some people like small companies, some middling ones and some only the big names. They follow more of those, but nobody is kept from a good idea.',
      'No way is the best one everywhere. The mood of the market, your money and the skill of the trader decide.',
    ],
    tab: 'staff',
    related: ['trader', 'perks', 'items', 'skillTree', 'situations'],
  },
  situations: {
    title: 'Perks that wait for a moment',
    needs: 'feature:situations',
    short: 'Some perks, items and skills only count at certain moments, such as while the market falls. The card says when.',
    sums: [
      `The moments: ${Object.values(SITUATIONS).join('; ')}.`,
      `A winning streak starts with ${WINNING_STREAK} good trades in a row, and a losing streak with ${LOSING_STREAK} bad ones.`,
      `For a trader, a while without a trade is ${formatDays(WAITED_DAYS)}.`,
      `A firm is tiny with up to ${QUIET_TEAM_SIZE} people, and an office is full with ${CLOSE_TEAM_SIZE}.`,
    ],
    tab: 'staff',
    related: ['perks', 'items', 'traderBuilds'],
  },
  traderTypes: {
    title: 'Types of traders',
    needs: 'feature:staffNatures',
    short: 'Each type trades in a way of its own. Look at how large, how many and how long their trades are.',
    more: [
      'A day trader reads the news every second and is soon out again. They lose more by clumsy orders, tire sooner and handle less money, so only a good one is worth it.',
      'A macro trader makes a few large trades and holds them long, often in funds and big companies. When the market falls, they buy little and small and sell sooner. They know little about single companies.',
      'A quant trader spreads the money over many small trades. They buy what the numbers call cheap, take gains early and do not care about stories, so good news passes them by.',
      'A dividend trader buys what pays well and keeps it. The dividends come on top of the result of a trade, and the card counts them. They are late when news breaks.',
      'An options trader bets on rises and falls with calls and puts. The only one who can earn when a price falls, and the one who loses most without skill.',
      'An industry specialist beats others of the same skill in one industry, and is worse than them on the whole market.',
      'A junior trader has no fixed habits. Perks, items and skills decide what becomes of them.',
      'Mixed types help each other: one is strong where another is blind. Your first person is an intern, who can be promoted into one of these later.',
    ],
    list: {
      title: 'All types',
      entries: () => TRADER_ARCHETYPES.map(({ name, description }) => ({ name, text: description })),
    },
    tab: 'staff',
    related: ['trader', 'desk', 'look', 'options', 'analystTypes'],
  },
  analystTypes: {
    title: 'Types of analysts',
    needs: 'feature:staffNatures',
    short: 'Each type is good at another part of the work. No one is good at all of it, so two different ones bring more than two of a kind.',
    list: {
      title: 'All types',
      entries: () => ANALYST_ARCHETYPES.map(({ name, description }) => ({ name, text: description })),
    },
    tab: 'staff',
    related: ['traderTypes', 'assignment'],
  },
  analyst: {
    title: 'Analyst',
    needs: 'role:analyst',
    short: 'Never trades, but makes traders better. Also hears news early, finds unknown companies and judges bosses.',
    sums: [
      `On stocks that both cover, a trader comes about ${percent(RESEARCH_MAX_BOOST)} closer to top skill with a perfect analyst who has enough time for them. Only the best analyst counts for each stock.`,
      `Someone who covers a sector or everything looks at ${SCOUT_SAMPLE} small companies in about ${formatDays(SCOUT_INTERVAL_DAYS)}, and brings you the best one if it is good enough.`,
      ...getSpecials('analyst'),
    ],
    list: getSkills('analyst'),
    tab: 'staff',
    related: ['advice', 'news', 'assignment'],
  },
  advice: {
    title: 'Time of an analyst',
    needs: 'feature:analystTime',
    short: 'Nobody can help everyone. Analysts split their time between your traders and work of their own.',
    sums: [
      `They have ${ADVICE_ATTENTION[0]?.[1]} parts of it at level 1, and up to ${ADVICE_ATTENTION.at(-1)?.[1]} with experience. The first parts help a trader the most.`,
      `Traders judge better what both follow, and learn up to ${percent(ADVICE_XP)} faster.`,
      `Two who have worked together for a long time get ${percent(ADVICE_BOND)} more out of it. Nobody forgets a partner.`,
      'The rest of the time goes to news, unknown companies and the people who run the known ones. More of it means more of all three.',
      `They think again about one part every ${formatDays(ADVICE_REVIEW_DAYS)}. They see who works on what, and who already gets help from a colleague.`,
    ],
    more: [
      'You can move them toward either side: help traders, or dig into companies. They lean that way and still decide alone.',
      'With a large team, one analyst has no time for everybody.',
    ],
    tab: 'staff',
    related: ['analyst', 'gems', 'news', 'verdicts'],
  },
  riskOfficer: {
    title: 'Risk officer',
    needs: 'role:riskOfficer',
    short: 'The only one who can stop your traders. Refuses orders that look like a loss, and closes dangerous trades. One is enough.',
    sums: [
      'Looks at some orders before they go out, and refuses what looks like a loss after costs. A weak officer also refuses good ones.',
      `Limits how much of the money goes into one stock: ${atSkills(RISK_LIMIT)}.`,
      `Looks at all open trades every ${formatDays(RISK_REVIEW_DAYS)} and may close one. Nobody may buy it back for ${formatDays(RISK_STOP_DAYS)}.`,
      'Large trades and wild stocks count as more dangerous. A weak officer panics after a fall.',
      'Helps weak traders most, who trade far too often. Strong ones lose a little if somebody checks them.',
      ...getSpecials('riskOfficer'),
    ],
    list: getSkills('riskOfficer'),
    tab: 'staff',
    related: ['watching', 'desk'],
  },
  watching: {
    title: 'Whom the risk officer watches',
    needs: 'feature:riskAttention',
    short: 'Nobody can check everyone. The risk officer picks the traders who need a second look, and trusts the others.',
    sums: [
      `Has ${WATCH_ATTENTION[0]?.[1]} parts of attention at level 1, and up to ${WATCH_ATTENTION.at(-1)?.[1]} with experience.`,
      `One part checks ${percent(1 / (1 + WATCH_HALF))} of a trader's orders, two parts ${percent(2 / (2 + WATCH_HALF))}, and four ${percent(4 / (4 + WATCH_HALF))}.`,
      `Whoever is checked learns from it, up to ${percent(WATCH_XP)} faster.`,
      `They think again about one part every ${formatDays(WATCH_REVIEW_DAYS)}. Whoever trades with a lot of money and little skill comes first.`,
      `A strict officer refuses an order unless it seems to bring at least ${percent(RISK_STRICT_BAR)}. A loose one lets a small loss pass.`,
    ],
    more: ['With a team of great traders they may watch nobody at all, unless you ask them to be strict.'],
    tab: 'staff',
    related: ['riskOfficer', 'desk'],
  },
  officeManager: {
    title: 'Office manager',
    needs: 'role:officeManager',
    short: 'The only one who hires cleaners. Keeps everyone fresh and looks after some people more than others. One is enough.',
    sums: [
      `One cleaner is enough for ${PEOPLE_PER_CLEANER} people. A good manager hires no more than it takes.`,
      ...getSpecials('officeManager'),
    ],
    list: getSkills('officeManager'),
    tab: 'staff',
    related: ['officeTime', 'cleanliness', 'seating', 'burnout'],
  },
  officeTime: {
    title: 'Whom the office manager looks after',
    needs: 'feature:officeTime',
    short: 'Apart from the cleaners, the office manager looks after some people. They work better or tire more slowly, and you can say what you would like.',
    sums: [
      `Has ${OFFICE_ATTENTION[0]?.[1]} parts of time at level 1, and up to ${OFFICE_ATTENTION.at(-1)?.[1]} with experience. They think again about one part every ${formatDays(OFFICE_REVIEW_DAYS)}.`,
      `A perfect one with all their time for one person makes them work ${percent(OFFICE_OUTPUT)} better and tire ${percent(1 - 1 / (1 + OFFICE_REST))} slower. One part brings half of that.`,
      `All the way to output, the first is twice as much, and people tire up to ${percent(OFFICE_PUSH)} faster. All the way to rest, nobody works better, and they tire even more slowly.`,
      'Whoever does a lot for the firm comes first, and so does whoever is tired.',
    ],
    tab: 'staff',
    related: ['officeManager', 'burnout', 'morale'],
  },
  hrManager: {
    title: 'HR manager',
    needs: 'role:hrManager',
    short: 'Finds out what people do not say before you hire them, and invites the most promising ones. One is enough.',
    sums: [
      `Talks to someone every ${formatDays(INTERVIEW_INTERVAL_DAYS)}: people who look for a job, and your team. One talk is worth ${formatDays(INTERVIEW_DAYS)} of working together, and up to ${formatDays(INTERVIEW_SKILL_DAYS)} more with skill.`,
      'Then says what may still be hidden. Weak ones are often wrong, and great ones hardly ever.',
      'The price does not follow from it. So a hidden talent costs no more than anyone else.',
      'Of several people who ask for a job, the HR manager invites one. They look at skill, potential and perks, and nobody needs a second person for a post.',
      ...getSpecials('hrManager'),
    ],
    more: ['In your company, the hiring manager does this for the people of the factory.'],
    list: getSkills('hrManager'),
    tab: 'staff',
    related: ['hrTime', 'hiddenSides', 'potential'],
  },
  hrTime: {
    title: 'Time of an HR manager',
    needs: 'feature:hrTime',
    short: 'An HR manager can look for new people or help your team to grow. They decide what matters more, and you can say what you would like.',
    sums: [
      `Has ${HR_ATTENTION[0]?.[1]} parts of time at level 1, and up to ${HR_ATTENTION.at(-1)?.[1]} with experience. They think again about one part every ${formatDays(HR_REVIEW_DAYS)}.`,
      `Each part for new people lets them meet ${INVITE_PER_PART} more before they invite one, and the next one comes sooner.`,
      `Whoever of your team gets their time learns up to ${percent(CARE_XP)} faster, and shows sooner how far they can grow. Two parts for one person are worth less than one each for two.`,
      'They prefer people who can still grow a lot. A weak HR manager is often wrong about that.',
    ],
    tab: 'staff',
    related: ['hrManager', 'recruits', 'potential'],
  },
  systemsEngineer: {
    title: 'Systems engineer',
    needs: 'role:systemsEngineer',
    short: 'Writes programs for your traders, who then handle more money and are faster. Also makes every trade cheaper and looks after your rules. One is enough.',
    sums: [
      `Perfect machines take up to ${percent(MACHINE_FEES)} off fees and slippage, and up to ${percent(MACHINE_ORDERS)} off what clumsy orders cost.`,
      `A program that knows its rule looks at an order before it goes out. If it looks like a mistake, it waits ${formatDays(HOLD_DAYS)}, and the rule asks again.`,
      'A program sees what your traders see. Whoever wrote it decides how well it judges.',
      ...getSpecials('systemsEngineer'),
    ],
    more: ['The first ones apply once a few people work for you.'],
    list: getSkills('systemsEngineer'),
    tab: 'staff',
    related: ['traderProgram', 'engineerTime', 'ruleTuning', 'automation'],
  },
  traderProgram: {
    title: 'Program for a trader',
    needs: 'feature:systemsEngineers',
    short: 'A systems engineer can write a program that does the legwork of one trader. The trader still decides what to buy.',
    sums: [
      `It collects the numbers and splits large orders. With a perfect program a trader handles ${percent(PROGRAM_BOOK)} more money and studies a trade in ${percent(PROGRAM_SPEED)} less time.`,
      'If your firm has no money left for them, a trader uses the time that this saves to study trades even faster.',
      'A program is only as good as whoever uses it, so it makes a good trader better and a bad one lose more.',
      'The report of an engineer counts the extra money exactly. What being faster brought is an estimate.',
      `It takes about ${formatDays(PROGRAM_DAYS)} to get to know a trader. When the mood of the market changes, it forgets ${percent(1 - PROGRAM_MOOD)} of that.`,
    ],
    tab: 'staff',
    related: ['systemsEngineer', 'engineerTime', 'regime'],
  },
  engineerTime: {
    title: 'Time of a systems engineer',
    needs: 'feature:systemsEngineers',
    short: 'A systems engineer divides their time between programs for your traders, the machines and your rules. You say whether they should be careful or aggressive.',
    sums: [
      `Has ${ENGINEER_ATTENTION[0]?.[1]} parts of time at level 1, and up to ${ENGINEER_ATTENTION.at(-1)?.[1]} with experience. They think again about one part every ${formatDays(ENGINEER_REVIEW_DAYS)}.`,
      `A program needs about ${formatDays(CARE_DAYS)} to get to know a rule, and forgets a little with every new number.`,
      `Careful ones write programs that let traders handle more money. Aggressive ones make traders faster and run the machines at their limit. Now and then these break down: for ${formatDays(OUTAGE_DAYS)} no program helps a trader, fees and slippage are ${percent(OUTAGE_COSTS - 1)} higher, and programs forget half of what they know.`,
    ],
    tab: 'staff',
    related: ['systemsEngineer', 'traderProgram', 'ruleTuning'],
  },
  ruleStewards: {
    title: 'Staff who run rules',
    needs: 'feature:ruleStewards',
    short: 'A systems engineer picks house rules by themselves, watches how they do and drops what does harm. What you touch becomes yours, and nobody else changes it.',
    sums: [
      'Before they pick a rule and its number, they look at what the firm holds right now: which trades it would close, and whether those still have something in them. The better they are, the more of the orders of their rules they also check before those go out.',
      'A beginner only knows taking gains and cutting losses, and often picks the wrong moment. Somebody good also hedges a downturn and puts a limit on a trader who keeps losing. A master also buys oil when news makes it dear.',
      'They change one thing at a time, watch a rule for a while before they judge it, and leave a failed one alone for a long time.',
      'The better they are, the sooner and the more surely they tell a good rule from a bad one. Perks for tests and for careful programs help with it.',
      'If you delete one of their rules, they do not bring it back until you allow it.',
    ],
    tab: 'automation',
    related: ['systemsEngineer', 'ruleTuning', 'automation'],
  },
  ruleTuning: {
    title: 'Other numbers for a rule',
    needs: 'feature:systemsEngineers',
    short: 'A systems engineer tries out other numbers for real, and keeps what did better. You can forbid it for each rule.',
    sums: [
      `They try one step up or down for about ${formatDays(TEST_DAYS)}, and never go below ${percent(1 / TUNE_RANGE)} or above ${percent(TUNE_RANGE)} of your number.`,
      'They compare what the orders did in the same time. With few orders that is partly luck, so a new number can also be worse.',
      'If the mood of the market changes meanwhile, the try does not count.',
      'If you type another number, they start again from yours.',
    ],
    tab: 'automation',
    related: ['systemsEngineer', 'ruleResult', 'automation'],
  },
  dealmaker: {
    title: 'Dealmaker',
    needs: 'role:dealmaker',
    short: 'Buys many shares at once for less than the price, and parts of companies that are not on the stock market yet. One is enough.',
    sums: [
      `Somebody with too many shares sells them for ${percent(LARGE_DISCOUNT)} less. Whoever lost a lot, or fears for the company, goes further down.`,
      `They promise to keep the shares for ${formatDays(DEAL_KEEP_DAYS)}, and then sell them at the usual price. If the price falls more than they saved, the deal loses money.`,
      `They wait up to ${formatDays(EARLY_KEEP_DAYS)} for a company to go public, and help it to get there. A stock costs more than a part that is hard to sell. If it does not get there, they sell the part again.`,
      'A weak one only sees how cheap something is, and not why.',
      ...getSpecials('dealmaker'),
    ],
    more: ['The first ones apply once a few people work for you.'],
    list: getSkills('dealmaker'),
    tab: 'staff',
    related: ['dealTime', 'dealMoney', 'gems'],
  },
  dealTime: {
    title: 'Time of a dealmaker',
    needs: 'feature:dealmakers',
    short: 'A dealmaker looks for sellers or bargains with those they found. You say whether you want safe or wild deals.',
    sums: [
      `Has ${DEAL_ATTENTION[0]?.[1]} parts of time at level 1, and up to ${DEAL_ATTENTION.at(-1)?.[1]} with experience. They think again about one part every ${formatDays(DEAL_REVIEW_DAYS)}.`,
      `Talks take ${formatDays(DEAL_TALK_DAYS)}. A seller who gets their time sells for up to ${percent(DEAL_HAGGLE)} less, and rarely takes another buyer. They talk to at most ${DEAL_TALKS} at once.`,
      `Each deal gets about ${percent(DEAL_PART)} of their money, and up to ${percent(DEAL_PART_BOLD)} more or less of that by how wild they are.`,
    ],
    tab: 'staff',
    related: ['dealmaker', 'dealMoney'],
  },
  dealMoney: {
    title: 'Money for deals',
    needs: 'feature:dealmakers',
    short: 'The part of your firm\'s money that only the dealmaker may use. Your traders do not get it, even while it waits for a deal.',
    sums: [
      `It is ${percent(DEAL_SHARE)} until you change it on the Deals page. What you keep back or save for does not count.`,
      'They never use more than they handle well, which grows with skill and level. The rest stays with your traders.',
    ],
    tab: 'firm',
    related: ['dealmaker', 'dealTime', 'handles'],
  },
  clientManager: {
    title: 'Client manager',
    needs: 'role:clientManager',
    short: 'Brings clients to your firm, gets better pay and sends traders to them. One is enough.',
    sums: [
      'They only send traders whom you have ticked on the Clients page. Without a tick, every client waits for you.',
      'They compare what a client should pay with what the trader would make at their own desk. A weak one is often wrong about it.',
      `A perfect one gets ${percent(CLIENT_DEAL)} more out of every client, also when you pick the trader.`,
      ...getSpecials('clientManager'),
    ],
    more: ['The first ones apply once a few people work for you.'],
    list: getSkills('clientManager'),
    tab: 'staff',
    related: ['clientTime', 'clients', 'reputation'],
  },
  clientTime: {
    title: 'Time of a client manager',
    needs: 'feature:clientManagers',
    short: 'A client manager meets new people or looks after the clients you have. You say whether you want many small ones or few big ones.',
    sums: [
      `Has ${CLIENT_ATTENTION[0]?.[1]} parts of time at level 1, and up to ${CLIENT_ATTENTION.at(-1)?.[1]} with experience. They think again about one part every ${formatDays(CLIENT_REVIEW_DAYS)}.`,
      `With a perfect one, clients come ${percent(CLIENT_MEET_SPEED)} sooner for each part that goes to new people.`,
      `A client who gets their time asks for up to ${percent(CLIENT_PATIENCE)} less gain and bears a larger loss. It takes about ${formatDays(CLIENT_TRUST_DAYS)} until they trust you that much. Who wants to beat the index fund still wants that.`,
      `All the way to big ones, clients bring ${CLIENT_SIZE_PULL} times the money, ask for ${percent(1 - CLIENT_SIZE_PULL ** -CLIENT_BIG_ASK)} less gain on it and take ${percent(CLIENT_SIZE_PULL ** CLIENT_RARITY - 1)} longer to come. All the way to small ones, they bring less and come sooner, but want the usual gain.`,
    ],
    tab: 'staff',
    related: ['clientManager', 'clients', 'handles'],
  },
  deskLeader: {
    title: 'Desk leader',
    needs: 'role:deskLeader',
    short: 'Decides which of your traders get more of the money, and teaches them. One is enough for all traders of the firm.',
    sums: [
      `Has ${LEADER_ATTENTION[0]?.[1]} parts of attention at level 1, and up to ${LEADER_ATTENTION.at(-1)?.[1]} with experience. Each part goes to one trader, and nobody gets more than half of them.`,
      `Thinks about one part again every ${formatDays(DESK_LEADER_REVIEW_DAYS)}. Traders who are away lose what they had, and attention goes cold in between.`,
      'A weak leader often backs the wrong person, or someone who was only lucky.',
      ...getSpecials('deskLeader'),
    ],
    more: ['The first ones apply once a few people work for you. With a single trader there is nothing to split.'],
    list: getSkills('deskLeader'),
    tab: 'staff',
    related: ['backing', 'budget', 'handles'],
  },
  backing: {
    title: 'Attention of the desk leader',
    needs: 'feature:deskLeaders',
    short: 'Whoever gets it may invest more of the money, handles more of it well, and learns faster.',
    sums: [
      `Each part makes a trader handle up to ${percent(LEADER_BOOK)} more, with a perfect leader.`,
      'Each part also counts when the money is split. What one trader gets is missing for the others.',
      `Lessons bring up to ${percent(LEADER_XP)} more XP. The first part teaches the most, so many traders with one part each learn more than one trader with all of them.`,
    ],
    more: [
      'You can move the leader toward either side: back the stars, or share evenly. They lean that way and still decide alone.',
      'What you let a trader invest still counts. A trader with 0% gets nothing.',
    ],
    tab: 'staff',
    related: ['deskLeader', 'budget', 'level'],
  },
  promotion: {
    title: 'Promotion',
    needs: 'feature:promotions',
    short: 'An intern with enough levels and skill can take up a way of trading of their own.',
    more: [
      'It is on the Person page of an intern. Each way asks for a level and one skill, and some for a number of good trades.',
      'Tap "What changes" to see their stats as they are now and as they would be, also before they are ready.',
      'Everything they learned stays: skills, experience, perks, items and memories. Their wage rises, and from then on they trade like that type.',
      'There is no way back, and no hurry: an intern who waits keeps growing, and no way closes.',
    ],
    list: {
      title: 'What each way takes',
      entries: () => PROMOTIONS.map(({ to, level, skill, min, goodTrades }) => ({
        name: ARCHETYPES_BY_ID.get(to)?.name ?? to,
        text: `Level ${level}, ${SKILL_LABELS[skill].toLowerCase()} ${min}${goodTrades ? `, ${goodTrades} good trades` : ''}.`,
      })),
    },
    related: ['level', 'traderTypes'],
  },
  trial: {
    title: 'Trial',
    needs: 'feature:trials',
    short: 'Somebody works for you for a while before you decide. They need no seat, and you find out what they are really like.',
    more: [
      'It is on the Hire page. One person at a time can be on trial, and nobody gets a second one.',
      'They do real work: they trade with your money, learn, and cost their wage. At the end you see what they brought.',
      'Then keep them on a free seat, let them take the seat of somebody else, or let them go. You can also decide before the end.',
      'The firm can invite people by itself, for one job or for any. An HR manager picks better ones.',
      'Whoever goes for them takes their experience along, and somebody new starts at level 1. So look at the level too.',
      'A few minutes are mostly luck for a trader. What you learn about their perks is certain.',
    ],
    sums: [
      `A trial takes ${formatDays(TRIAL_DAYS)}. Afterwards they wait ${formatDays(TRIAL_WAIT_DAYS)} for an answer and go on working. Without one they go home.`,
      `It costs ${formatPercent(TRIAL_FEE, 0)} of their price. If they stay you pay only the rest, and if they go that part is gone.`,
      `You get to know them ${TRIAL_INSIGHT} times as fast as others, so no perk is hidden at the end. How far they can grow shows ${TRIAL_WATCH} times as fast, and stays a guess.`,
      `The chair is there from ${TRIAL_FROM_TEAM} people on. The firm only invites somebody if the trial costs at most ${formatPercent(TRIAL_INVITE_CASH, 0)} of its cash.`,
    ],
    tab: 'staff',
    page: 'hire',
    related: ['recruits', 'hiddenSides', 'potential', 'hrManager'],
  },
  recruits: {
    title: 'People who look for a job',
    short: 'Some wait for you as long as it takes. Others find another job after a while, and new ones come.',
    more: ['With an HR manager, more promising people come.', 'The price follows from what everyone can see. So someone cheap can still have a lot of potential.'],
    needs: 'feature:recruits',
    tab: 'staff',
    related: ['hiringPool', 'recruitHold', 'trial', 'potential', 'perks', 'hrManager'],
  },
  hiringPool: {
    title: 'New people and ads',
    needs: 'feature:hiringPool',
    short: 'The better the name of your firm, the more people look for a job there, and the more they can do already.',
    more: [
      'On open days a few people come by who only stay until the next one.',
      'A known firm also meets people who can grow further. A firm without a name meets nobody who can become a master.',
      'An HR manager with the Star Magnet line brings more people who were born with something rare.',
      'If nobody fits, an ad brings new people at once. Whoever you pin, and whoever waits for you, stays on the list.',
      'An HR manager can look for one job first. That takes a little longer, and somebody great with another job can still come.',
    ],
    sums: [
      `A known firm has up to ${RECRUIT_SUPPLY.places} more recruits at a time, who can do ${RECRUIT_SUPPLY.skill.min} to ${RECRUIT_SUPPLY.skill.max} points more when they come. How far they can grow stays the same.`,
      `An open day is every ${formatDays(OPEN_DAY_DAYS)}, with up to ${OPEN_DAY_GUESTS} guests.`,
      `One ad can run every ${formatDays(RECRUIT_AD.days)}. It costs more for a firm with a better name.`,
      `You can pin ${RECRUIT_PINS.alone} of them, and up to ${RECRUIT_PINS.best} with a very good HR manager.`,
      `If the HR manager looks for one job, ${formatPercent(SCOUT_CHANCE.min, 0)} to ${formatPercent(SCOUT_CHANCE.max, 0)} of the people they meet do it, by their skill.`,
    ],
    tab: 'staff',
    page: 'hire',
    related: ['recruits', 'recruitHold', 'hrManager'],
  },
  recruitHold: {
    title: 'Asking recruits to wait',
    needs: 'feature:recruitHold',
    short: 'Your HR manager can ask somebody who would soon take another job to wait for you.',
    more: ['Whoever waits keeps the place of somebody new, so ask only those who are worth it.'],
    sums: [
      `They stay ${formatDays(RECRUIT_HOLD_DAYS.min)} to ${formatDays(RECRUIT_HOLD_DAYS.max)} longer, by the skill of the HR manager. Nobody can be asked twice.`,
      `${RECRUIT_HOLDS} people can wait for you at the same time.`,
    ],
    tab: 'staff',
    page: 'hire',
    related: ['recruits', 'hrManager', 'trial'],
  },
  teamRules: {
    title: 'House rules in extra teams',
    needs: 'feature:teamRules',
    short: 'Each chief decides which of your selling rules fit their own people. “Main team only” on a rule keeps them from using it.',
    sums: [
      'A chief asks what a rule would sell in their team now, and what it did there so far. Good leaders see that better and look again sooner.',
      'Careful chiefs like rules that sell, bold ones less so. What you wish from them counts too.',
      'They also look at orders before those go out, the better they are the more of them.',
      'Rules that buy, and rules for one trader, stay with the main team.',
      'In a team a rule only touches the trades and the money of that team.',
    ],
    tab: 'automation',
    related: ['teams', 'ruleStewards', 'automation'],
  },
  reportCard: {
    title: 'Report card',
    needs: 'feature:reportCards',
    short: 'Whether somebody is worth their wage: what they brought lately, what they cost, and how often they were right.',
    more: [
      'It is on the card of everyone in the office. The line below their name says it in short.',
      'A bad while happens to everyone. Compare it with what they brought since you hired them.',
      'For an analyst it counts their part in trades. Early news and hidden gems come on top.',
      'What an office manager or an HR manager does has no price, so their report says what they changed.',
    ],
    sums: [
      `"Lately" is about the last ${formatDays(REPORT_MEMORY_DAYS)}, and the newest results count most. It starts after ${formatDays(REPORT_MIN_DAYS)}.`,
      'Dividends count as well, from the moment they are paid out and after the running costs of a fund. The card shows them apart from the trades, so you see whether the trading itself pays. Dividends that bought more shares count once.',
      'A round between teams counts only trades, not dividends.',
      'Open trades count with what they are worth now, so nobody looks good by holding on to losses.',
      `A trade that a risk officer refused or closed counts by what the price did in the next ${formatDays(DESK_HORIZON_DAYS)}. A purchase that did not happen also saved its fees.`,
      'A trader can be too expensive for your size: worth the wage, but only with more money to work with.',
    ],
    tab: 'staff',
    related: ['teamwork', 'stats', 'handles'],
  },
  teamwork: {
    title: 'Who helped whom',
    short: 'Shows what a colleague changed: a trade that the trader would have missed, or did not dare to make.',
    sums: [
      'For each choice, the game also works out what the person would have done alone, with the same luck. The difference is what the help did.',
    ],
    tab: 'staff',
    related: ['analyst', 'decisions'],
  },
  assignment: {
    title: 'Focus',
    needs: 'feature:ownFocus',
    short: 'What someone works on: the whole market, one industry or a single stock. They choose it themselves.',
    sums: [
      `They look at it again about every ${formatDays(FOCUS_DAYS)}.`,
      'They compare the chances there, their own skill for it, how much can go wrong and the cost of moving. Better people judge this better.',
      'The narrower it is, the better they do it, but the fewer new chances come up. Over time they get to know an industry, and that counts too.',
      'Only stocks that their desk holds already come to mind as a focus of their own, unless you ask for one.',
      `You can say what you would like. That counts a lot, but it is no order. If they do something else, they think about it again after about ${formatDays(FOCUS_WISH_DAYS)}.`,
    ],
    tab: 'staff',
    related: ['skill', 'desk', 'decisions', 'knowledge', 'experts'],
  },
  lifeGoals: {
    title: 'Goals in life',
    needs: 'feature:lifeGoals',
    short: 'Every trader wants something from life and works towards it. They pick it themselves, and it changes what they do.',
    more: [
      'Nobody can be given a goal, but you can stand behind one or ask somebody to leave it. Some goals suit your firm better than others: a trader who hates to lose holds on to losses, and one who dreams of an industry gets to know it.',
      'Chiefs of extra teams have goals as well. The people in their teams tell only their chief about theirs.',
      'If somebody saves up for a course and you pay for it, they have what they wanted.',
    ],
    sums: [
      'What they pick depends on their nature, on what they can do and on what happened, such as a colleague who did better lately. It is never twice the same in a row.',
      `Somebody who reached a goal is proud for ${formatDays(GOAL_PAUSE_DAYS)}: ${percent(GOAL_MOOD.reached)} more morale. Whoever gave up has ${percent(-GOAL_MOOD.failed)} less for as long.`,
      'The 1st, 3rd, 6th and 10th goal, and so on, each bring a skill point.',
      `Goals get larger: each one that they reached adds ${percent(GOAL_GROWTH)}, and some of them grow more slowly.`,
      `You can stand behind ${GOAL_BACKS} people at a time. Their goal pulls ${GOAL_BACKED} times as much, and they have ${percent(GOAL_MOOD.back)} more morale.`,
      `A goal that you ask them to leave costs ${percent(-GOAL_MOOD.aside)} morale, and is forgotten after ${formatDays(GOAL_FORGET_DAYS)}.`,
    ],
    list: {
      title: 'What people want',
      entries: () => onlyOn('lifeGoal', LIFE_GOALS).map(({ name, effect, who }) => ({ name: who === 'chief' ? `${name} (chiefs)` : name, text: effect })),
    },
    tab: 'staff',
    related: ['decisions', 'morale', 'assignment', 'teams'],
  },
  experts: {
    title: 'Industry experts',
    needs: 'feature:industryExperts',
    short: 'Some traders want to know one industry really well and settle there. Others like a bit of everything.',
    more: [
      'Each trader has an industry that always interested them, and feels more and more at home in the one they know. It pulls at what they choose to work on, but it never forbids anything.',
      'An expert depends on their industry. While its companies do better than others, people there call them more often and they handle more money. While it does badly, it is the other way round.',
      'Somebody who watches the whole market has steadier results. Experts in several industries make up for each other. If an industry goes through bad times, you can ask its expert to work on something else.',
    ],
    sums: [
      `Somebody is an expert once they know ${percent(EXPERT_FROM)} of an industry, but what they know counts from the first day on.`,
      `Knowing everything about an industry brings up to ${percent(EXPERT_BOOK_CLIMATE)} more money that they handle well there, or as much less. Contacts call up to twice as often, or not at all.`,
      `The best and the worst times are when its companies did ${percent(CLIMATE_FULL)} better or worse than those of other industries lately, without what moved the whole market.`,
      `If you ask somebody for something else, or they follow a dream, what they like counts only ${percent(CALLING_ASIDE)} as much.`,
      'On loan, the client says what they work on.',
    ],
    tab: 'staff',
    related: ['knowledge', 'assignment', 'desk'],
  },
  knowledge: {
    title: 'Knowledge of an industry',
    needs: 'feature:fieldKnowledge',
    short: 'Traders and analysts get to know the industry they work in. Nobody ever forgets it.',
    more: [
      'Someone who knows an industry judges it better, and has contacts there who now and then sell below the price.',
      'Working on a single stock teaches less about its industry, and watching the whole market teaches nothing.',
    ],
    sums: [
      `After ${formatDays(KNOWLEDGE_DAYS)} in an industry, someone knows half of it. The first days teach the most, and there is always more to learn.`,
      `Someone who knows everything would work like a person with ${Math.round(KNOWLEDGE_SKILL * MAX_SKILL)} more skill there. ${percent(KNOWLEDGE_CONTACT_CHANCE)} of their purchases would come from a contact, up to ${percent(KNOWLEDGE_CONTACT_DISCOUNT)} below the price. The better they are at their job, the better the deal.`,
      `While they watch the whole market, they can use only ${percent(KNOWLEDGE_USE.macro)} of what they know.`,
    ],
    list: {
      title: 'How well they know it',
      entries: () => KNOWLEDGE_RANKS.map(({ from, name }) => ({ name, text: `From ${percent(from)}` })),
    },
    tab: 'staff',
    related: ['assignment', 'skill'],
  },
  level: {
    title: 'Level and XP',
    short: 'People get better by working. Levels bring skill, points for the skill tree and a higher salary.',
    sums: [
      `Work brings ${STAFF_XP_PER_SECOND} XP each second, changed by bonuses. People who rest learn nothing.`,
      'What happens to them brings more. Hard times and bad losses teach the most.',
      'Each level takes more XP than the one before, and brings a little less skill. No skill can pass the potential.',
      `Better gear, offices and lessons from trades help beginners in full, and veterans less and less: ${LESSON_BY_LEVEL.map(([level, value]) => `${percent(value)} at level ${level}`).join(', ')}.`,
      `After level ${MASTER_LEVEL} skill points stay as they are, and skills grow on as mastery. Levels go on to ${MAX_STAFF_LEVEL} for people of the trading firm, very slowly. They still bring a wider view, more money to handle and new titles.`,
    ],
    tab: 'staff',
    related: ['skillTree', 'levelRewards', 'potential'],
  },
  levelRewards: {
    title: 'What levels open',
    short: 'Some levels open something extra. How often it works still depends on skill.',
    sums: [`Chance of a special moment, whenever there is an occasion: ${atSkills(MOMENT_CHANCE)}.`],
    list: {
      title: 'All of them',
      entries: () =>
        LEVEL_REWARDS.map(({ level, name, description, roles }) => ({
          name: `Level ${level}: ${name}`,
          text: roles ? `${roles.map((role) => ROLES[role].plural).join(', ')}. ${description}` : description,
        })),
    },
    tab: 'staff',
    related: ['level', 'items'],
  },
  mastery: {
    title: 'Mastery past 99',
    needs: 'feature:mastery',
    short: 'People of the trading firm keep growing after level 99, and their skills do too.',
    more: [
      'Past level 99 every level brings skill, and how far a skill can go rises with it. Above 99 a skill counts in the work a little more softly, and every rank of mastery brings closer study, a longer watch list and fewer clumsy orders.',
      'From a skill of 200 some jobs add something of their own. Teachers with mastery teach better.',
    ],
    sums: [
      `A rank every ${MASTERY_STEP} points past ${MAX_SKILL}. Skills go to ${MAX_STAT}.`,
      `How far levels go, by the reputation of the firm: ${LEVEL_GATES.map(({ reputation, levelCap }) => `${levelCap} from ${reputation}`).join(', ')}.`,
    ],
    list: {
      title: 'What levels open for traders',
      entries: () => LEVEL_BAND_UNLOCKS.map(({ level, text }) => ({ name: `Level ${level}`, text: `${text.charAt(0).toUpperCase()}${text.slice(1)}.` })),
    },
    tab: 'staff',
    related: ['level', 'levelRewards', 'potential'],
  },
  perks: {
    title: 'Perks',
    needs: 'feature:traits',
    short: 'What someone is born with. Perks never change, and good ones are rare.',
    more: ['People with rare perks cost more to hire, but look for a job longer.'],
    sums: [
      `Out of 100 perks: ${Object.values(TRAIT_RARITIES).map(({ name, weight }) => `${name.toLowerCase()} ${weight < 1 ? 'less than 1' : formatPercent(weight / RARITY_WEIGHTS, 0).replace('%', '')}`).join(', ')}.`,
    ],
    list: {
      title: 'All perks',
      entries: () =>
        onlyOn('perk', TRAITS).map(({ name, rarity, description }) => ({
          name,
          text: `${TRAIT_RARITIES[rarity].name}. ${description}`,
        })),
    },
    related: ['skillTree', 'items', 'hiddenSides'],
  },
  titles: {
    title: 'Titles',
    needs: 'feature:titles',
    short: 'Names that people earn at work. What it takes stays secret until somebody does it.',
    more: ['A title stays for good, and its bonus adds to everything else. It needs no place like an item.'],
    related: ['items', 'perks', 'skillBooks'],
  },
  skillBooks: {
    title: 'Skill books',
    needs: 'feature:skillBooks',
    short: 'Books that people come across at work. Each opens a line that only they can learn.',
    more: ['A book turns up after what somebody did or where the firm has moved. Its steps cost the same points as the rest of the tree.'],
    related: ['skillTree', 'skillLine', 'titles'],
  },
  hiddenSides: {
    title: 'How well you know someone',
    needs: 'feature:hiddenSides',
    short: 'People tell you what you want to hear. The longer they work for you, the more you see.',
    more: ['Some perks never come up when people apply, good and bad ones. Until they show, they still count.'],
    sums: [
      `After ${formatDays(INSIGHT_FULL_DAYS)} of working together nobody has secrets any more. The first ones can show after ${formatDays(HIDDEN_TRAIT_MIN_DAYS)}.`,
      `Chance that someone keeps quiet about a perk: ${Object.values(TRAIT_RARITIES).map(({ name, hideChance }) => `${name.toLowerCase()} ${percent(hideChance)}`).join(', ')}.`,
      'What changes the wage is never hidden.',
    ],
    tab: 'staff',
    related: ['perks', 'hrManager', 'potential', 'mentors'],
  },
  mentors: {
    title: 'Mentors',
    needs: 'feature:mentors',
    short: 'Somebody who has learned all they can still has something to give: they teach a colleague of the same job.',
    more: ['It costs them a part of their own work, so it is a choice.', 'The student learns faster, but does not get further than their own potential.'],
    sums: [`From level ${MENTOR.level} on, somebody at their limit multiplies what their student learns by at least ${MENTOR.teaching}.`],
    tab: 'staff',
    related: ['potential', 'recruits'],
  },
  potential: {
    title: 'Potential',
    short: 'The most that any skill of this person can reach, as a rank from F to S. It takes hours until you know it.',
    more: [
      'On the first day nobody can tell. The longer you work together, the fewer ranks are left. What the lit ranks say is always true.',
      'An HR manager, or in a factory the hiring manager, finds out faster. They also name one rank after a talk. Good ones are usually right, and a weak one can be sure and wrong.',
      'Talent shows in how fast somebody learns, too. Whoever gets better unusually quickly may have a lot in them.',
      'Once a skill cannot grow any more, what a level brings goes to the others. So everyone becomes more complete with time.',
      'Nobody who is there on the first day can reach the top. Those who can come by later, and at first they look like everyone else.',
    ],
    list: {
      title: 'Ranks',
      entries: () => POTENTIAL_RANKS.map(({ id, from, description }) => ({ name: id, text: `From ${from} on. ${description}` })),
    },
    sums: [
      `Everyone learns at their own speed, by the skill they can reach. Compared with usual: ${atSkills(TALENT_SPEED)}.`,
      `After ${formatDays(POTENTIAL_FULL_DAYS)} side by side you know it exactly. A talk is worth ${formatDays(POTENTIAL_TALK_DAYS)}, and up to ${formatDays(POTENTIAL_TALK_SKILL_DAYS)} more for skill.`,
      `The first people of the firm and of the garage can reach at most ${FIRST_PEOPLE_LIMIT}.`,
      `How far off somebody is when they name a rank, in skill points: ${atSkills(POTENTIAL_ERROR, String)}.`,
    ],
    tab: 'staff',
    related: ['level', 'skill', 'hiddenSides'],
  },
  skillRank: {
    title: 'Rank',
    short: 'What somebody with this skill is called, from Newcomer to Living Legend. Only a name: the skill does the work.',
    more: ['Traders have names of their own. Everyone can climb until their potential stops them.'],
    list: {
      title: 'From lowest to highest',
      entries: () => SKILL_RANKS.map(({ minSkill, name }) => ({ name, text: `From skill ${minSkill}.` })),
    },
    tab: 'staff',
    related: ['skill', 'potential', 'style'],
  },
  skillTree: {
    title: 'Skill tree',
    needs: 'feature:skillTrees',
    short: 'Decides how someone works. Levels bring points, and each branch is best in another situation.',
    more: [
      'You spend the points yourself. If you would rather not, tick "Learns on their own" for one person, or for everyone you hire from now on. They start with branches that suit most people, and you can pick others.',
      'Leaders and the heads of subsidiaries plan for the people they hire.',
      'At some steps a person can only take one of two ways. A plan lets them choose, or you teach them the one you want.',
      'You can reset a branch to get its points back, but that is expensive.',
    ],
    tab: 'staff',
    sums: [
      `Each level up to ${EARLY_POINT_LEVELS} brings a point, and then every ${LATE_POINT_INTERVAL} levels.`,
      'Nobody ever gets enough points for the whole tree, so everyone turns out different.',
    ],
    related: ['level', 'skillLine', 'stacking'],
  },
  skillLine: {
    title: 'Skill line',
    needs: 'feature:skillLines',
    short: 'A branch of their own that people find in themselves at work. Nobody knows it when you hire them.',
    more: [
      'It is an extra way to spend the same points, so nobody has to use it.',
      'Someone who becomes a CEO finds another one, because a new job brings out another side.',
    ],
    sums: [`It shows somewhere between level ${LINE_LEVELS.min} and ${LINE_LEVELS.max}. Rare lines are as seldom as rare perks.`],
    tab: 'staff',
    related: ['skillTree', 'perks', 'level'],
  },
  morale: {
    title: 'Morale',
    short: 'How happy someone is at work. Happy people get more done and tire more slowly.',
    sums: [
      `At full morale people do all they can, and at none ${percent(MIN_MORALE_OUTPUT)} of it.`,
      'It moves slowly. Burnout and unpaid costs pull it down, and rest lifts it.',
    ],
    tab: 'staff',
    related: ['burnout', 'unpaid', 'cleanliness'],
  },
  burnout: {
    title: 'Burnout',
    short: 'How tired someone is. It grows with work and goes away with rest.',
    sums: [
      `At full burnout only ${percent(1 - BURNOUT_OUTPUT_LOSS)} of the work gets done, and the person has to rest until they are better.`,
      'It grows faster with bad morale, and slowly while the team is small.',
    ],
    tab: 'staff',
    related: ['breaks', 'morale'],
  },
  courses: {
    title: 'Courses',
    needs: 'feature:courses',
    short: 'Money and tiredness now, for a better skill later. You pick the skill, and everyone takes each course once.',
    more: [
      'It is on the card of a person. They go on working while they study.',
      'A course cannot lift anybody above their potential. So it is worth most for people who can still grow.',
      'It is a bet at the start: what you pay for it is missing for trades.',
    ],
    sums: ['The more somebody knows already, the less a course teaches them. At skill 50 it is about half of what a beginner learns.'],
    list: {
      title: 'All courses',
      entries: () =>
        onlyOn('course', COURSES).map(({ name, description, cost, days, gain }) => ({
          name,
          text: `${description} ${formatWholeMoney(cost)}, ${formatDays(days)}, up to ${gain} points for a beginner.`,
        })),
    },
    tab: 'staff',
    page: 'team',
    related: ['skill', 'burnout', 'skillTree'],
  },
  breaks: {
    title: 'Breaks',
    needs: 'feature:breaks',
    short: 'Everyone goes for a break by themselves once they are this tired, and comes back rested. You choose when, for one person or for everyone.',
    more: [
      'Early breaks keep people fresh, and late ones keep them at their desk. Nobody watches the trades of a trader who is away.',
      'At 100% they work until they burn out, and then need much longer.',
    ],
    sums: [
      `They come back at ${percent(BREAK_RETURN_LEVEL)} burnout. Without a word from you they go at ${percent(DEFAULT_BREAK_AT)}.`,
    ],
    tab: 'staff',
    related: ['burnout', 'morale'],
  },
  items: {
    title: 'Personal items',
    needs: 'feature:items',
    short: 'People earn them by what happens to them at work. Each has a good and a bad side.',
    more: [
      'You decide which ones are in use. They belong to the person and leave with them.',
      `They come in tiers: ${Object.values(RARITIES).map(({ name }) => name.toLowerCase()).join(', ')}. The rarer one is, the longer it takes to earn.`,
      'Of a few items there is only one in the world. They let their owner do something that nobody else can.',
    ],
    list: {
      title: 'All items',
      entries: () =>
        onlyOn('perk', PERSONAL_ITEMS).map(({ name, description, rarity, ability }) => ({
          name,
          text: [`${RARITIES[rarity].name}.`, description, ability && ABILITIES[ability].description].filter(Boolean).join(' '),
        })),
    },
    tab: 'staff',
    related: ['stacking'],
  },
  cleanliness: {
    title: 'Clean office',
    needs: 'feature:cleanliness',
    short: 'In a clean office people tire more slowly and are happier.',
    sums: [
      `Up to ${SELF_CLEANING_TEAM} people keep it in order by themselves. A larger team needs cleaners, or it gets dirtier.`,
    ],
    tab: 'office',
    related: ['officeManager', 'morale', 'burnout'],
  },
  seating: {
    title: 'Who sits together',
    needs: 'feature:seating',
    short: 'Neighbours help each other, more the longer they share a desk. Only an office manager decides who sits where.',
    more: ['Better office managers find better pairs. They look at one person at a time, and moving someone costs what two have got used to.'],
    sums: [
      `An analyst helps the trader beside them up to ${percent(SEAT_RESEARCH)} more.`,
      `Whoever sits beside a more experienced colleague of the same job learns up to ${percent(SEAT_XP)} faster. ${SEAT_LEVELS} levels between them are enough for that.`,
      `After ${formatDays(SEAT_CLOSE_DAYS)} half of it is there.`,
    ],
    tab: 'office',
    related: ['officeManager', 'teamwork', 'level'],
  },
  rooms: {
    title: 'Rooms',
    needs: 'feature:rooms',
    short: 'Large buildings have a floor plan. You decide which room is where, and your people choose where they sit.',
    more: [
      'Everybody looks around now and then for a better desk. Skilled people find the right one more often, and nobody likes to move all the time.',
      'Which plan is best depends on your team. Fast traders love a loud floor, and people who think long need quiet. Beginners want to learn, and masters have no use for a training room.',
      'Swapping two rooms is free, but everybody in them has to settle in again.',
    ],
    sums: [
      `After ${formatDays(ROOM_SETTLE_DAYS)} in a room, half of what it brings is there.`,
      `Half of the noise next door comes through the wall. One point of noise makes somebody who needs quiet about ${percent(ROOM_NOISE_LOSS)} worse. A trading floor has two.`,
      `An analyst helps traders in the same room or next door up to ${percent(ROOM_TIPS)} more, and even more from a research room.`,
      'Rooms only touch if they share a wall, not a corner.',
    ],
    list: {
      title: 'All rooms',
      entries: () => onlyOn('room', ROOMS).map((room) => ({ name: room.name, text: `${room.description} ${describeRoom(room).join('. ')}.` })),
    },
    tab: 'office',
    related: ['office', 'seating', 'burnout', 'level'],
  },
  bonuses: {
    title: 'Bonuses of the firm',
    short: 'What your people, your office and your gear do for everyone.',
    now: (state) =>
      getBonusViews(getModifiers(state)).map((bonus) => ({
        label: bonus.label,
        value: formatBonus(bonus),
      })),
    tab: 'office',
    related: ['stacking'],
  },
  stacking: {
    title: 'How bonuses add up',
    short: 'Bonuses of one kind are added together. Cuts get weaker the more you have, so nothing ever becomes free.',
    sums: [
      'Twice +10% is +20%.',
      `Twice −50% leaves a third, not nothing: ${formatWholeMoney(300)} become ${formatWholeMoney(100)}.`,
    ],
    related: ['bonuses', 'skillTree', 'items'],
  },
} satisfies Record<string, Topic>
