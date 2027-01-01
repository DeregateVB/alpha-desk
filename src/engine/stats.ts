import { getSkillCeiling } from './mastery'
import {
  ADVICE_BOND,
  COMEBACK_LOSS,
  THOUGHTS_AT_ONCE,
  DEAL_FIND_DAYS,
  DESK_HYPE_SCALE,
  DESK_JUDGMENT_SCALE,
  LEADER_BOOK,
  LEANING_STRENGTH,
  RUN_GAIN,
  OPINION_ERROR,
  STUDY_ERROR,
  EARLY_FIND_DAYS,
  MACHINE_FEES,
  MACHINE_ORDERS,
  EVENT_LEAD_DAYS,
  MAX_SKILL,
  RESEARCH_MAX_BOOST,
  RISK_JUDGMENT_SCALE,
  SCOUT_INTERVAL_DAYS,
} from '../data/config'
import { toggleItem } from './actions/staff'
import { MISTAKES } from '../data/mistakes'
import { PERKS_BY_ID } from '../data/perks'
import { CLUE_DEPTH, JUDGMENT_ERROR, NOTICE_CHANCE, SELF_KNOWLEDGE, TEMPTATION } from '../data/skillCurves'
import { SKILL_LABELS } from '../data/staff'
import { LEANING_WORDS } from '../data/wishes'
import type { GameModifiers, GameState, Perk, StaffMember, StaffSkill, StaffTaskId } from '../types/game'
import { getAdviceLesson, getAdviceReviewDays, getDigging } from './advice'
import { readCurve, type LeaningId } from './decision'
import {
  getInsightReader,
  getPositionShare,
  getResearchStrength,
  getSlip,
  getTraderBudget,
  strain,
} from './desk'
import { getSideThoughts, getThoughtsAtOnce } from './desk/sideLooks'
import { getBackingStrength, getCoaching, getReviewDays } from './backing'
import { getTeaching } from './experience'
import { getPeoplePerCleaner } from './housekeeping'
import { asKnown, getInsightShare, getTalkDays } from './insight'
import { BASE_MODIFIERS, getModifiers, getSourceModifiers, OFFSET_KEYS } from './modifiers'
import { getMomentChance, MOMENT_IDS } from './moments'
import { getLookDays } from './looks'
import { getLearnedView, type LearnedView } from './mistakes'
import { getProofView, type ProofView } from './proof'
import { getEffectsOf } from './programs'
import { getDrive } from './lifeGoals'
import { getPersonModifiers, getSalary, getSees } from './person'
import { getSelfKnowledge } from './opinions'
import { getAssetLimit, getStopDays } from './riskOffice'
import { getFindChance, getHaggling } from './deals'
import { getCareTarget, getMachineGain, getTestDays } from './engineering'
import { getHandledMoney } from './handledMoney'
import { getClientSize, getDeal, getMeetSpeed, getPatience } from './clientTime'
import { getSupport } from './officeTime'
import { getCareLesson, getPicks } from './hrTime'
import { getCheckedShare, getWatchLesson, getWatchReviewDays } from './watching'
import { getScoutSkill } from './scouting'
import { BONUS_INFO } from './selectors'
import { getBurnoutRate, getLessons, getXpRate } from './staff'
import { getEffectiveness, getOutput } from './staffMember'
import { canDo } from './staffTasks'
import { getEarlyNewsChance } from './tips'
import { getNoticeChance } from './thinking'
import { getWatchlist, getWatchlistSize } from './watchlist'

/**
 * Everything a person can do as numbers, and where each part of a number comes from.
 *
 * Nothing is calculated here. A stat reads the same function that the game uses, and the
 * sources are found by reading it again and again: first with the bare person, then with one
 * more thing each time (`LAYERS`). So a new skill, item or perk shows up by itself, and a
 * change of the rules cannot make the page wrong.
 *
 * Everything is as the player knows it. A hidden perk changes no number until it shows.
 */

/** A person and the world around them, with some parts still missing. */
interface Scene {
  state: GameState
  person: StaffMember
  /** The same person while they work. Too much money makes them worse. */
  worker: StaffMember
  mods: GameModifiers
}

/** How a value is written. `skill` is a number up to 99, and `change` a share more or less than usual. */
export type StatUnit =
  | 'skill' | 'share' | 'change' | 'times' | 'money' | 'wage' | 'annual' | 'growth' | 'days' | 'count' | 'xp' | 'ticks'

export type StatGroup = 'work' | 'person' | 'firm'

/** `S` is what a value is read from, and `P` the person. */
export interface Stat<S = Scene, P = StaffMember> {
  id: string
  label: string
  group: StatGroup
  unit: StatUnit
  /** Less of it is better. Null if neither is. */
  isLessBetter?: boolean | null
  has: (person: P) => boolean
  /** Left out for whoever has nothing of it. */
  isOptional?: boolean
  /** Something has to open it, such as a level, and until then the value is 0. */
  opensLater?: boolean
  read: (scene: S) => number
  /** What the number means in the game, as one sentence. */
  says?: (value: number) => string
}

const percent = (share: number, digits = 0): string => `${(share * 100).toFixed(digits)}%`
const does = (task: StaffTaskId) => (person: StaffMember) => canDo(person, task)
const everyone = () => true

/** Asked by several stats for the same scene, and it looks at every asset that they follow. */
const skills = new WeakMap<Scene, number>()

/** The skill that counts in their decisions. For a trader, the average of what they follow now. */
function getSkillAtWork(scene: Scene): number {
  const before = skills.get(scene)
  if (before !== undefined) return before
  const { state, worker } = scene
  let skill = Math.min(getSkillCeiling(worker), getEffectiveness(worker) * MAX_SKILL)
  if (canDo(worker, 'trade')) {
    const read = getInsightReader(state, worker)
    const followed = getWatchlist(state, worker)
    if (followed.length > 0) skill = followed.reduce((sum, def) => sum + read(def).skill, 0) / followed.length
  }
  skills.set(scene, skill)
  return skill
}

/** An order of this size shows what clumsy orders cost. */
const SAMPLE_ORDER = 1_000
/** A price that ran up by this much shows what hype does. */
const SAMPLE_HYPE = 0.05

/** What a full leaning is worth against a sale, as a share of the money in the trade. */
const SALE_LEANING = LEANING_STRENGTH * DESK_JUDGMENT_SCALE
const tellHolding = (value: number, what: string): string =>
  value === 0
    ? `They sell ${what} as soon as it seems right.`
    : `They sell ${what} ${value > 0 ? 'later' : 'earlier'}, as if it would rise ${percent(Math.abs(value), 1)} ${value > 0 ? 'more' : 'less'} than they think.`

const TASTES = ['rising', 'fallen', 'small', 'middle', 'big', 'income', 'goods'] as const satisfies readonly LeaningId[]

/** In the order of the page, the most important first. To add one, append it to its job. */
const STATS: readonly Stat[] = [
  {
    id: 'skill',
    label: 'Skill at work',
    group: 'work',
    unit: 'skill',
    has: everyone,
    read: getSkillAtWork,
    says: () => 'Out of 99, for what they work on now. It counts in every decision they make.',
  },
  {
    id: 'hype',
    label: 'Falls for hype',
    group: 'work',
    unit: 'share',
    isLessBetter: true,
    has: does('trade'),
    read: (scene) => readCurve(TEMPTATION, getSkillAtWork(scene)) * getPersonModifiers(scene.worker).temptationMult,
    says: (value) =>
      `When a price has just run up ${percent(SAMPLE_HYPE)}, they believe that about ${percent(SAMPLE_HYPE * DESK_HYPE_SCALE * value, 1)} more will follow. After a fall they panic in the same way.`,
  },
  {
    id: 'notice',
    label: 'Sees a chance',
    group: 'work',
    unit: 'share',
    has: does('trade'),
    read: (scene) => readCurve(NOTICE_CHANCE, getSkillAtWork(scene)),
    says: (value) => `Of 100 possible trades, good or bad, they notice ${Math.round(value * 100)} each time they look.`,
  },
  {
    id: 'error',
    label: 'Misjudges a trade',
    group: 'work',
    unit: 'share',
    isLessBetter: true,
    has: does('trade'),
    read: (scene) => readCurve(JUDGMENT_ERROR, getSkillAtWork(scene)) * (OPINION_ERROR * STUDY_ERROR) / getPersonModifiers(scene.worker).studyMult,
    says: (value) => `When they add up all they know, they are usually off by ${percent(value, 1)} of the money in a trade.`,
  },
  {
    id: 'clues',
    label: 'Sees what others miss',
    group: 'work',
    unit: 'share',
    has: does('trade'),
    read: (scene) => getNoticeChance(getSkillAtWork(scene), 1, true, getPersonModifiers(scene.worker).studyMult),
    says: (value) => `Of 100 usual clues about a stock, ${Math.round(value * 100)} come to their mind when they study it.`,
  },
  {
    id: 'depth',
    label: 'Thinks past the first thought',
    group: 'work',
    unit: 'share',
    has: does('trade'),
    read: (scene) => readCurve(CLUE_DEPTH, getSkillAtWork(scene)),
    says: () => 'Such as how much of the good news is in the price already. The rest is taken as it looks.',
  },
  {
    id: 'honesty',
    label: 'Knows what they do not know',
    group: 'work',
    unit: 'share',
    has: does('trade'),
    read: ({ worker }) => readCurve(SELF_KNOWLEDGE, getSelfKnowledge(worker)),
    says: () => 'It follows risk control. Without it they feel sure of everything and trade too large.',
  },
  {
    id: 'follows',
    label: 'Follows at once',
    group: 'work',
    unit: 'count',
    has: does('trade'),
    read: ({ worker }) => getWatchlistSize(worker),
    says: () => 'Stocks and funds that they know well enough to buy, if they work on the whole market.',
  },
  {
    id: 'channels',
    label: 'Studies at once',
    group: 'work',
    unit: 'count',
    has: does('trade'),
    read: ({ worker }) => 1 + getSideThoughts(getThoughtsAtOnce(worker)),
    says: () => `Trades that they think about side by side. Level and skill bring more, up to ${THOUGHTS_AT_ONCE}. Each one takes as long as ever.`,
  },
  {
    id: 'slip',
    label: 'Lost by clumsy orders',
    group: 'work',
    unit: 'money',
    isLessBetter: true,
    has: does('trade'),
    read: ({ worker }) => getSlip(worker, SAMPLE_ORDER),
    says: () => `With every order of $${SAMPLE_ORDER.toLocaleString('en-US')}.`,
  },
  {
    id: 'handles',
    label: 'Money they handle well',
    group: 'work',
    unit: 'money',
    has: does('trade'),
    read: ({ state, person }) => getTraderBudget(state, person).handles,
    says: () => 'They invest no more than this, unless you let them.',
  },
  {
    id: 'position',
    label: 'Usually in one trade',
    group: 'work',
    unit: 'share',
    isLessBetter: null,
    has: does('trade'),
    read: ({ state, worker }) => getPositionShare(worker, getWatchlist(state, worker).length),
    says: () => 'Of all the money they may invest, more if they are very sure and less if they doubt. Less means steadier results, more means larger wins and losses.',
  },
  {
    id: 'study',
    label: 'Studies a trade',
    group: 'work',
    unit: 'days',
    isLessBetter: null,
    has: does('trade'),
    read: (scene) => getLookDays(scene.worker, getSkillAtWork(scene)),
    says: () => 'Before they buy or sell. With idle money they are faster.',
  },
  {
    id: 'hold',
    label: 'Holds on',
    group: 'work',
    unit: 'change',
    isLessBetter: null,
    has: does('trade'),
    read: ({ state, worker }) => (getDrive(state, worker).hold ?? 0) * SALE_LEANING,
    says: (value) => tellHolding(value, 'any trade'),
  },
  {
    id: 'comeback',
    label: 'Holds on to a loss',
    group: 'work',
    unit: 'change',
    isLessBetter: null,
    has: does('trade'),
    read: ({ state, worker }) => (getDrive(state, worker).comeback ?? 0) * SALE_LEANING,
    says: (value) => tellHolding(value, `a trade that has lost ${percent(COMEBACK_LOSS)} or more`),
  },
  {
    id: 'care',
    label: 'Care when studying',
    group: 'work',
    unit: 'share',
    has: does('trade'),
    read: ({ worker }) => getPersonModifiers(worker).studyMult,
    says: () => 'Compared with most people. More of it means more clues and smaller mistakes, once they take their time for a trade.',
  },
  {
    id: 'run',
    label: 'Lets gains run',
    group: 'work',
    unit: 'change',
    isLessBetter: null,
    has: does('trade'),
    read: ({ state, worker }) => (getDrive(state, worker).run ?? 0) * SALE_LEANING,
    says: (value) => tellHolding(value, `a trade that has won ${percent(RUN_GAIN)} or more`),
  },
  // A taste is only there for whoever has one.
  ...TASTES.map((id): Stat => ({
    id: `taste-${id}`,
    label: LEANING_WORDS[id].more.trait,
    group: 'work',
    unit: 'change',
    isLessBetter: null,
    isOptional: true,
    has: (person) => canDo(person, 'trade') || (canDo(person, 'inquire') && id !== 'rising' && id !== 'fallen' && id !== 'income' && id !== 'goods'),
    read: ({ state, worker }) => (getDrive(state, worker)[id] ?? 0) * SALE_LEANING,
    says: (value) => `They ${value < 0 ? 'avoid' : 'look for'} them, as if they were worth up to ${percent(Math.abs(value), 1)} ${value < 0 ? 'less' : 'more'}. A much better idea still wins.`,
  })),
  ...Object.entries(MISTAKES).map(([id, { name }]): Stat => ({
    id: `sees-${id}`,
    label: `Eye for: ${name}`,
    group: 'work',
    unit: 'count',
    isOptional: true,
    has: does('trade'),
    read: ({ worker }) => getSees(worker)[id] ?? 0,
    says: (value) => `Skill points ${value < 0 ? 'less' : 'more'} than usual when they think about this.`,
  })),
  {
    id: 'research',
    label: 'Help for traders',
    group: 'work',
    unit: 'share',
    has: does('advise'),
    read: ({ state, person }) =>
      RESEARCH_MAX_BOOST *
      getResearchStrength(state, person, person.assignment.scope === 'sector' ? person.assignment.sector : ''),
    says: (value) => `With two parts of their time, a trader who covers the same assets gets ${percent(value)} closer to top skill there.`,
  },
  {
    id: 'bond',
    label: 'More help for old partners',
    group: 'work',
    unit: 'share',
    has: does('advise'),
    read: ({ person }) => ADVICE_BOND * getPersonModifiers(person).bondMult,
    says: () => 'How much more their help brings a trader once the two know each other well.',
  },
  {
    id: 'adviceLesson',
    label: 'Lesson from one part of their time',
    group: 'work',
    unit: 'share',
    has: does('advise'),
    read: ({ person }) => getAdviceLesson(person, 1),
    says: () => 'How much faster a trader learns with it. More parts add less and less.',
  },
  {
    id: 'adviceReview',
    label: 'Thinks about their time every',
    group: 'work',
    unit: 'days',
    isLessBetter: true,
    has: does('advise'),
    read: ({ person }) => getAdviceReviewDays(person),
    says: () => 'Then they look again at who needs help. Help that is fresh is worth more.',
  },
  {
    id: 'news',
    label: 'Hears news early',
    group: 'work',
    unit: 'share',
    has: does('advise'),
    read: ({ state, person }) => 1 - (1 - getEarlyNewsChance(state, person)) ** EVENT_LEAD_DAYS,
    says: (value) => `Of 100 stories in their field, they hear ${Math.round(value * 100)} before everyone else does.`,
  },
  {
    id: 'finds',
    label: 'Looks at small companies every',
    group: 'work',
    unit: 'days',
    isLessBetter: true,
    has: does('scout'),
    read: ({ state, person }) => SCOUT_INTERVAL_DAYS / getDigging(state, person),
    says: () => 'With the time that they keep for it now. Whoever works on a single stock has none.',
  },
  {
    id: 'gems',
    label: 'Misjudges a hidden gem',
    group: 'work',
    unit: 'share',
    isLessBetter: true,
    has: does('scout'),
    read: ({ person }) => readCurve(JUDGMENT_ERROR, getScoutSkill(person)),
    says: () => 'How far off their guess about an unknown company usually is.',
  },
  {
    id: 'riskError',
    label: 'Misjudges an order',
    group: 'work',
    unit: 'share',
    isLessBetter: true,
    has: does('checkOrders'),
    read: (scene) => readCurve(JUDGMENT_ERROR, getSkillAtWork(scene)) * RISK_JUDGMENT_SCALE,
    says: () => 'How far off they usually are when they refuse an order or let it pass.',
  },
  {
    id: 'limit',
    label: 'Most in one asset',
    group: 'work',
    unit: 'share',
    isLessBetter: null,
    has: does('limitRisk'),
    read: ({ person }) => getAssetLimit(person),
    says: () => 'Of all your money, for an asset with normal swings. Wild ones get less.',
  },
  {
    id: 'caution',
    label: 'Worry about large trades',
    group: 'work',
    unit: 'times',
    isLessBetter: null,
    has: does('stopTrades'),
    read: ({ person }) => getPersonModifiers(person).cautionMult,
    says: () => 'Next to a usual risk officer. More worry closes more trades.',
  },
  {
    id: 'stop',
    label: 'Length of a stop',
    group: 'work',
    unit: 'days',
    isLessBetter: null,
    has: does('stopTrades'),
    read: ({ person }) => getStopDays(person),
    says: () => 'How long nobody may buy again what they closed.',
  },
  {
    id: 'cleaning',
    label: 'People per cleaner',
    group: 'work',
    unit: 'count',
    has: does('runOffice'),
    read: ({ person }) => getPeoplePerCleaner(person),
    says: () => 'How many colleagues one cleaner can clean up after.',
  },
  {
    id: 'checked',
    label: 'Checks with two parts of attention',
    group: 'work',
    unit: 'share',
    has: does('checkOrders'),
    read: ({ person }) => getCheckedShare(person, 2),
    says: () => 'Of all orders of that trader, before they go out. More parts add less and less.',
  },
  {
    id: 'crisis',
    label: 'Skill while the market falls',
    group: 'work',
    unit: 'skill',
    has: does('checkOrders'),
    read: ({ worker }) => Math.min(getSkillCeiling(worker), getEffectiveness(worker) * MAX_SKILL * getPersonModifiers(worker).crisisMult),
    says: () => 'Out of 99. It counts when they refuse an order or close a trade.',
  },
  {
    id: 'watchLesson',
    label: 'Lesson from one part',
    group: 'work',
    unit: 'share',
    has: does('checkOrders'),
    read: ({ person }) => getWatchLesson(person, 1),
    says: () => 'How much faster a trader learns with one part of their attention.',
  },
  {
    id: 'watchReview',
    label: 'Thinks about whom to watch every',
    group: 'work',
    unit: 'days',
    isLessBetter: true,
    has: does('checkOrders'),
    read: ({ person }) => getWatchReviewDays(person),
    says: () => 'Sooner means that they notice sooner who needs it now.',
  },
  {
    id: 'talk',
    label: 'Found out per talk',
    group: 'work',
    unit: 'days',
    has: does('meetPeople'),
    read: (scene) => getTalkDays(getSkillAtWork(scene), getPersonModifiers(scene.person).insightMult),
    says: () => 'One talk tells as much about a person as working with them for this long.',
  },
  {
    id: 'programBook',
    label: 'More money for a trader, with two parts of their time',
    group: 'work',
    unit: 'share',
    has: does('writePrograms'),
    read: ({ person }) => getEffectsOf(person, getCareTarget(person, 2)).book - 1,
    says: () => 'Once the program knows the trader.',
  },
  {
    id: 'programSpeed',
    label: 'Less time per trade, with two parts of their time',
    group: 'work',
    unit: 'share',
    has: does('writePrograms'),
    read: ({ person }) => 1 - getEffectsOf(person, getCareTarget(person, 2)).look,
    says: () => 'Once the program knows the trader.',
  },
  {
    id: 'machineGain',
    label: 'Lower costs of clumsy orders, with one part of their time',
    group: 'work',
    unit: 'share',
    has: does('runMachines'),
    read: ({ person }) => MACHINE_ORDERS * getMachineGain(person, 1),
    says: () => `Fees and slippage get lower too, by ${Math.round((100 * MACHINE_FEES) / MACHINE_ORDERS)}% of that. More parts add less and less.`,
  },
  {
    id: 'ruleCare',
    label: 'Orders of a rule that its program looks at, with one part of their time',
    group: 'work',
    unit: 'share',
    has: does('tuneRules'),
    read: ({ person }) => getCareTarget(person, 1),
    says: () => 'Once the program has got to know the rule.',
  },
  {
    id: 'testSpeed',
    label: 'Time to try out another number',
    group: 'work',
    unit: 'days',
    isLessBetter: true,
    has: does('tuneRules'),
    read: ({ person }) => getTestDays(person),
    says: () => 'A longer try is less often wrong.',
  },
  {
    id: 'dealPrice',
    label: 'Gets off the price with one part of their time',
    group: 'work',
    unit: 'share',
    has: does('makeDeals'),
    read: ({ person }) => getHaggling(person, 1),
    says: () => 'On top of what the seller offers. More parts add less and less.',
  },
  {
    id: 'dealSpeed',
    label: 'Sellers found with one part of their time',
    group: 'work',
    unit: 'times',
    has: does('makeDeals'),
    read: ({ person }) => getFindChance(person, 'block', 1) * DEAL_FIND_DAYS,
    says: () => 'Next to a perfect dealmaker without any extras.',
  },
  {
    id: 'earlyDeals',
    label: 'Companies found before they go public',
    group: 'work',
    unit: 'times',
    has: does('openDoors'),
    read: ({ person }) => getFindChance(person, 'early', 1) * EARLY_FIND_DAYS,
    says: () => 'Next to a perfect dealmaker without any extras. They also get listed sooner.',
  },
  {
    id: 'dealMoney',
    label: 'Money in deals that they handle well',
    group: 'work',
    unit: 'money',
    has: does('makeDeals'),
    read: ({ person }) => getHandledMoney(person),
    says: () => 'They never have more in deals, however rich your firm is.',
  },
  {
    id: 'clientPay',
    label: 'More pay from clients',
    group: 'work',
    unit: 'share',
    has: does('findClients'),
    read: ({ person }) => getDeal(person) - 1,
    says: () => 'What they get on top when they bargain, also for a trader whom you send.',
  },
  {
    id: 'clientSpeed',
    label: 'Clients come sooner with one part of their time',
    group: 'work',
    unit: 'share',
    has: does('findClients'),
    read: ({ person }) => getMeetSpeed(person, 1) - 1,
    says: () => 'Each more part for new people adds the same again.',
  },
  {
    id: 'clientPatience',
    label: 'Clients ask for less with one part of their time',
    group: 'work',
    unit: 'share',
    has: does('findClients'),
    read: ({ person }) => getPatience(person, 1),
    says: () => 'A smaller gain is enough for whoever is looked after. More parts add less and less.',
  },
  {
    id: 'clientSize',
    label: 'Money that new clients bring',
    group: 'work',
    unit: 'times',
    isLessBetter: null,
    has: does('findClients'),
    read: ({ worker }) => getClientSize(worker),
    says: () => 'Next to clients who come alone. Large ones are rarer.',
  },
  {
    id: 'supportOutput',
    label: 'Better work from one part of their time',
    group: 'work',
    unit: 'share',
    has: does('runOffice'),
    read: ({ person }) => getSupport(person, 1).output - 1,
    says: () => 'How much better somebody works with it. The setting decides how much of it is rest.',
  },
  {
    id: 'supportRest',
    label: 'Less tired from one part of their time',
    group: 'work',
    unit: 'change',
    has: does('runOffice'),
    read: ({ person }) => 1 - getSupport(person, 1).tiring,
    says: (value) => (value < 0 ? 'Below zero, because people who are pushed tire faster.' : 'How much more slowly somebody tires with it.'),
  },
  {
    id: 'breaks',
    label: 'Recovery on breaks',
    group: 'firm',
    unit: 'times',
    has: does('runOffice'),
    read: ({ person }) => getPersonModifiers(person).breakMult,
    says: () => 'Faster means that everyone in the office is back sooner.',
  },
  {
    id: 'rent',
    label: 'Rent of the office',
    group: 'firm',
    unit: 'times',
    isLessBetter: true,
    has: does('runOffice'),
    read: ({ person }) => getPersonModifiers(person).rentMult,
    says: () => 'Next to what is in the contract.',
  },
  {
    id: 'met',
    label: 'People met with two parts of their time',
    group: 'work',
    unit: 'count',
    has: does('inviteRecruits'),
    read: ({ person }) => getPicks(person, 2),
    says: () => 'Out of these they invite one who seems the best.',
  },
  {
    id: 'care',
    label: 'Lesson from one part of their time',
    group: 'work',
    unit: 'share',
    has: does('inviteRecruits'),
    read: ({ person }) => getCareLesson(person, null, 1),
    says: () => 'How much faster somebody of your team learns with it. More parts add less and less.',
  },
  {
    id: 'backing',
    label: 'More money handled per part',
    group: 'work',
    unit: 'share',
    has: does('backTraders'),
    read: ({ person }) => LEADER_BOOK * getBackingStrength(person),
    says: () => 'How much more a trader handles with each part of their attention.',
  },
  {
    id: 'coaching',
    label: 'Lesson from one part',
    group: 'work',
    unit: 'share',
    has: does('coachTraders'),
    read: ({ person }) => getCoaching(person, 1) - 1,
    says: () => 'How much faster a trader learns with one part of their attention. More parts add less and less.',
  },
  {
    id: 'review',
    label: 'Looks at the desk every',
    group: 'work',
    unit: 'days',
    isLessBetter: true,
    has: does('backTraders'),
    read: ({ person }) => getReviewDays(person),
    says: () => 'Then they think again about whom they back. Attention goes cold in between, so more looks make it worth more.',
  },
  {
    id: 'luck',
    label: 'Falls for a lucky streak',
    group: 'work',
    unit: 'share',
    isLessBetter: true,
    has: does('backTraders'),
    read: (scene) => readCurve(TEMPTATION, getSkillAtWork(scene)) * getPersonModifiers(scene.person).temptationMult,
    says: () => 'How much of the luck or bad luck of a trader they take for skill.',
  },
  {
    id: 'moment',
    label: 'Chance of a special moment',
    group: 'work',
    unit: 'share',
    opensLater: true,
    has: everyone,
    read: ({ person }) => Math.max(0, ...MOMENT_IDS.map((id) => getMomentChance(person, id))),
    says: (value) => (value > 0 ? 'Each time there is an occasion for it.' : 'Their level has not opened it yet. Until then, bonuses for it do nothing.'),
  },
  {
    id: 'output',
    label: 'Output',
    group: 'person',
    unit: 'share',
    has: everyone,
    read: ({ person }) => getOutput(person),
    says: () => 'How much of their skill they can use. Morale and burnout change it.',
  },
  {
    id: 'xp',
    label: 'XP',
    group: 'person',
    unit: 'xp',
    has: everyone,
    read: ({ state, person, mods }) => getXpRate(person, mods, getLessons(state).get(person.id) ?? 1),
    says: () => 'For time at work. What happens on hard days comes on top.',
  },
  {
    id: 'burnout',
    label: 'Burnout speed',
    group: 'person',
    unit: 'times',
    isLessBetter: true,
    has: everyone,
    read: ({ person, mods }) => getBurnoutRate(person, mods) / getBurnoutRate(getBare(person), BASE_MODIFIERS),
    says: (value) => (value < 1 ? 'They tire more slowly than usual.' : 'Next to someone happy without any bonuses.'),
  },
  {
    id: 'teaching',
    label: 'XP of a student',
    group: 'person',
    unit: 'times',
    opensLater: true,
    has: everyone,
    read: ({ person }) => getTeaching(person),
    says: (value) => (value > 0 ? 'How much faster a student learns with them.' : 'Their level does not allow teaching yet. Until then, bonuses for it do nothing.'),
  },
  {
    id: 'salary',
    label: 'Salary',
    group: 'person',
    unit: 'wage',
    isLessBetter: true,
    has: everyone,
    read: ({ person }) => getSalary(person),
  },
  // What they add for everybody. A new bonus of the firm is here by itself.
  ...BONUS_INFO.map(({ key, label, inSeconds, isLessBetter }): Stat => ({
    id: `firm-${key}`,
    label,
    group: 'firm',
    unit: inSeconds ? 'ticks' : 'change',
    isLessBetter,
    has: everyone,
    read: ({ state, person }) => {
      const value = getSourceModifiers({ ...state, staff: [person] }, 'staff')[key]
      return OFFSET_KEYS.has(key) ? value : value - BASE_MODIFIERS[key]
    },
  })),
]

/** Somebody without anything that changes how they work, at the first level. */
function getBare(person: StaffMember): StaffMember {
  return {
    ...person,
    level: 1,
    traits: [],
    perks: [],
    studentId: null,
    study: undefined,
    room: undefined,
    morale: 1,
    burnout: 0,
    // Someone who rests or is burned out is shown as they are at work.
    resting: false,
    burnedOut: false,
    onBreak: false,
  }
}

/** One cause: who or what it is, and the scene with it. */
export interface Layer<S = Scene> {
  label: string
  kind: string
  add: (scene: S) => S
}

export const PERK_KINDS: Readonly<Record<Perk['kind'], string>> = {
  skill: 'Skill tree',
  line: 'Skill line',
  item: 'Item',
  trait: 'Perk',
  type: 'Type',
  title: 'Title',
  book: 'Book',
}

const withPerson = (scene: Scene, change: Partial<StaffMember>): Scene => {
  const person = { ...scene.person, ...change }
  return { ...scene, person, worker: person }
}

/** What makes up a person, from the inside out. Each one is added to those before. */
function getLayers(state: GameState, member: StaffMember): Layer[] {
  const known = { ...state, staff: state.staff.map((person) => asKnown(state, person)) }
  const { traits = [], perks, level, morale, burnout, studentId, study, room } = asKnown(state, member)
  const perkLayers = [...traits, ...perks].flatMap((id): Layer[] => {
    const perk = PERKS_BY_ID.get(id)
    if (!perk) return []
    return [{
      label: perk.name,
      kind: PERK_KINDS[perk.kind],
      add: (scene) =>
        withPerson(scene, perk.kind === 'trait'
          ? { traits: [...(scene.person.traits ?? []), id] }
          : { perks: [...scene.person.perks, id] }),
    }]
  })
  const others = (keep: boolean) => known.staff.filter(({ id }) => id === member.id || keep)
  return [
    { label: `Level ${level}`, kind: 'Experience', add: (scene) => withPerson(scene, { level }) },
    ...perkLayers,
    {
      label: 'Knowledge of industries',
      kind: 'Experience',
      add: (scene) => ({ ...scene, state: { ...scene.state, knowledge: state.knowledge } }),
    },
    ...(state.lifeGoals.people[member.id]?.goal ? [{ label: 'What they want from life', kind: 'Now', add: (scene: Scene) => ({ ...scene, state: { ...scene.state, lifeGoals: state.lifeGoals } }) }] : []),
    ...(studentId ? [{ label: 'Teaches a colleague', kind: 'Now', add: (scene: Scene) => withPerson(scene, { studentId }) }] : []),
    ...(study ? [{ label: 'Takes a course', kind: 'Now', add: (scene: Scene) => withPerson(scene, { study }) }] : []),
    { label: `Morale ${percent(morale)}`, kind: 'Now', add: (scene) => withPerson(scene, { morale }) },
    { label: `Burnout ${percent(burnout)}`, kind: 'Now', add: (scene) => withPerson(scene, { burnout }) },
    ...(room ? [{ label: 'Room they sit in', kind: 'Firm', add: (scene: Scene) => withPerson(scene, { room }) }] : []),
    {
      label: 'Office',
      kind: 'Firm',
      add: (scene) => ({ ...scene, mods: getSourceModifiers({ ...known, staff: others(false) }, 'office') }),
    },
    {
      label: 'Equipment',
      kind: 'Firm',
      add: (scene) => ({ ...scene, mods: getSourceModifiers(known, 'office', 'equipment') }),
    },
    {
      label: 'Colleagues',
      kind: 'Firm',
      add: (scene) => ({ ...scene, state: { ...scene.state, staff: known.staff }, mods: getModifiers(known) }),
    },
    {
      label: 'More money than they handle well',
      kind: 'Now',
      add: (scene) => ({ ...scene, worker: strain(scene.person, getTraderBudget(scene.state, scene.person)) }),
    },
  ]
}

export interface StatSource {
  key: string
  label: string
  kind: string
  /** What it added to the value. */
  change: number
  /** Whether it is good for the player. Null if that depends. */
  isGood: boolean | null
}

export interface StatView {
  id: string
  label: string
  group: StatGroup
  unit: StatUnit
  value: number
  /** Their level has not opened it yet. */
  isLocked: boolean
  says: string | null
  /** The value before the first source, and what it comes from. */
  start: number
  startLabel: string
  startNote: string
  /** What changed it since, in order. Together with `start` they are the value. */
  sources: StatSource[]
}

export interface StatsView {
  id: string
  name: string
  /** The heading of each group. */
  titles: Readonly<Record<StatGroup, string>>
  stats: StatView[]
  /** How well the player knows them, from 0 to 1. */
  known: number
  /** What their perks did in real decisions. Empty for those who make none that are compared. */
  proof: ProofView[]
  /** What they learned from their own mistakes. */
  learned: LearnedView[]
}

/** Smaller changes come from rounding. */
const SMALLEST = 1e-9

/** Reads the stats of one person, as if they had learned `more` as well. Null if they have left. */
export type StatsReader = (state: GameState, more?: readonly string[]) => StatsView | null

export interface StatChange {
  stat: StatView
  /** The value before. */
  from: number
}

/** What a skill step would change now, before anybody pays for it. */
export const previewStep = (read: StatsReader, state: GameState, stepId: string): StatChange[] =>
  getStatChanges(read(state), read(state, [stepId]))

/** The stats that differ between two looks at one person. */
export function getStatChanges(was: StatsView | null, becomes: StatsView | null): StatChange[] {
  const before = new Map(was?.stats.map((stat) => [stat.id, stat.value]))
  return (becomes?.stats ?? []).flatMap((stat): StatChange[] => {
    const from = before.get(stat.id) ?? 0
    return Math.abs(stat.value - from) < SMALLEST ? [] : [{ stat, from }]
  })
}

/** What putting an item to use, or away, would change. Nothing where there is no free place. */
export function previewItem(state: GameState, staffId: string, itemId: string): StatChange[] {
  const result = toggleItem(state, staffId, itemId)
  return result.ok ? getStatChanges(getStatsView(state, staffId), getStatsView(result.state, staffId)) : []
}

/** What a promotion would change, also while the gate is still closed. */
export function previewPromotion(state: GameState, staffId: string, archetypeId: string): StatChange[] {
  const promoted: GameState = {
    ...state,
    staff: state.staff.map((member) => (member.id === staffId ? { ...member, archetypeId } : member)),
  }
  return getStatChanges(getStatsView(state, staffId), getStatsView(promoted, staffId))
}

/** What a title or a book gives: the stats without it and with it. */
export function previewHonour(state: GameState, staffId: string, perkId: string): StatChange[] {
  const without: GameState = {
    ...state,
    staff: state.staff.map((member) => (member.id === staffId ? { ...member, perks: member.perks.filter((id) => id !== perkId) } : member)),
  }
  return getStatChanges(getStatsView(without, staffId), getStatsView(state, staffId))
}

/** Reads a stat in every scene. Whatever changes from one to the next is due to the layer between them. */
export function explainStat<S, P>(
  stat: Stat<S, P>,
  scenes: readonly S[],
  layers: readonly Layer<S>[],
  startLabel: string,
  startNote: string,
): StatView {
  const { id, label, group, unit, isLessBetter = false, opensLater = false, read, says } = stat
  const values = scenes.map(read)
  const [start = 0] = values
  const value = values.at(-1) ?? start
  const sources = layers.flatMap(({ label: name, kind }, i): StatSource[] => {
    const change = (values[i + 1] ?? 0) - (values[i] ?? 0)
    if (Math.abs(change) < SMALLEST) return []
    return [{ key: `${i}:${name}`, label: name, kind, change, isGood: isLessBetter === null ? null : change < 0 === isLessBetter }]
  })
  const isLocked = opensLater && value === 0
  return { id, label, group, unit, value, isLocked, says: says?.(value) ?? null, start, startLabel, startNote, sources }
}

const TITLES: StatsView['titles'] = {
  work: 'At work',
  person: 'The person',
  firm: 'What they do for the whole firm',
}

/** All stats of someone in the trading firm. Null if they have left. */
export function getStatsView(before: GameState, staffId: string, more: readonly string[] = []): StatsView | null {
  const found = before.staff.find(({ id }) => id === staffId)
  if (!found) return null
  const member = { ...found, perks: [...found.perks, ...more] }
  const state = { ...before, staff: before.staff.map((person) => (person === found ? member : person)) }
  const { [member.id]: _known, ...knowledge } = state.knowledge
  const bare = getBare(member)
  const layers = getLayers(state, member)
  let scene: Scene = { state: { ...state, knowledge, lifeGoals: { ...state.lifeGoals, people: {} }, staff: [bare] }, person: bare, worker: bare, mods: BASE_MODIFIERS }
  const scenes = [scene]
  for (const { add } of layers) {
    scene = add(scene)
    // Whoever looks for the person in the state has to find them as they are in this scene.
    const { person } = scene
    scene = { ...scene, state: { ...scene.state, staff: scene.state.staff.map((m) => (m.id === person.id ? person : m)) } }
    scenes.push(scene)
  }

  const own = (Object.entries(member.skills) as [StaffSkill, number][])
    .map(([skill, value]) => `${SKILL_LABELS[skill]} ${Math.round(value)}`)
    .join(', ')
  const stats = STATS.filter(({ has }) => has(member)).flatMap((stat) => {
    const view = explainStat(stat, scenes, layers, 'On their own', own)
    // Nobody does something for every bonus of the firm.
    const canMiss = stat.isOptional || stat.group === 'firm'
    return canMiss && view.value === 0 && view.sources.length === 0 ? [] : [view]
  })
  return { id: member.id, name: member.name, titles: TITLES, stats, known: getInsightShare(state, member.id), proof: canDo(member, 'trade') ? getProofView(state, member) : [], learned: getLearnedView(state, member.id) }
}
