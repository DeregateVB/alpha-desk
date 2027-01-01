/**
 * What a skill level means for a decision, as points of a line from skill 1 to
 * 99. Every step has to be felt, so early levels change the most.
 */
export type SkillCurve = readonly [skill: number, value: number][]

/** How far off a guess usually is, as a share of the real value. */
export const JUDGMENT_ERROR: SkillCurve = [
  [1, 0.6],
  [10, 0.45],
  [20, 0.35],
  [30, 0.25],
  [50, 0.15],
  [70, 0.08],
  [99, 0.03],
  // Only masters get past 99, see `getSkillCeiling`.
  [139, 0.022],
]

/** How many points somebody who knows people is usually off when they say how far a person can grow. */
export const POTENTIAL_ERROR: SkillCurve = [
  [1, 24],
  [20, 18],
  [50, 11],
  [99, 3],
  // Only masters get past 99, see `getSkillCeiling`.
  [139, 2.4],
]

/** How fast people learn, by how far they can grow. So whoever learns unusually fast has a lot in them. */
export const TALENT_SPEED: SkillCurve = [
  [1, 0.7],
  [50, 0.85],
  [72, 1],
  [90, 1.3],
  [99, 1.5],
]

/**
 * How people think something through (`thinking.ts`). The chance that a usual clue comes to
 * their mind, such as what the end of good times means for a stock.
 */
export const CLUE_NOTICE: SkillCurve = [
  [1, 0.1],
  [20, 0.36],
  [35, 0.55],
  [50, 0.7],
  [70, 0.84],
  [99, 0.97],
  // Only masters get past 99, see `getSkillCeiling`.
  [139, 0.99],
]

/** How far they get from what a clue seems to mean at first to what it really means. */
export const CLUE_DEPTH: SkillCurve = [
  [1, 0.05],
  [20, 0.3],
  [35, 0.5],
  [50, 0.68],
  [70, 0.85],
  // Nobody ever sees all of it.
  [99, 0.97],
  // Only masters get past 99, see `getSkillCeiling`.
  [139, 0.99],
]

/** How well they know how little they know. The rest of it is feeling sure for no reason. */
export const SELF_KNOWLEDGE: SkillCurve = [
  [1, 0.05],
  [20, 0.3],
  [50, 0.7],
  [70, 0.88],
  [99, 0.97],
  // Only masters get past 99, see `getSkillCeiling`.
  [139, 0.99],
]

/** Chance to see one's own mistake after a loss. By self-knowledge. */
export const MISTAKE_INSIGHT: SkillCurve = [
  [1, 0.15],
  [20, 0.35],
  [50, 0.65],
  [70, 0.8],
  [99, 0.95],
]

/** How many assets a trader follows at once. An industry fits, and the whole market never does. */
export const WATCHLIST_SIZE: SkillCurve = [
  [1, 30],
  [20, 48],
  [50, 90],
  [70, 130],
  [99, 190],
  [124, 220],
]

/** The same by LEVEL, as a factor. Somebody with years of names in their head keeps an eye on more of them. */
export const WATCH_BY_LEVEL: SkillCurve = [
  [1, 0.9],
  [50, 1],
  [99, 1.15],
  [300, 1.3],
]

/**
 * How many things a trader can study at once, by LEVEL. It is rounded down and never more than `MOST_THOUGHTS`.
 * Each one takes as long as ever, so this brings more trades side by side and never faster ones.
 */
export const CHANNELS_BY_LEVEL: SkillCurve = [
  [1, 1],
  [25, 1.4],
  [50, 2.2],
  [99, 2.8],
  [200, 3],
  [300, 3.6],
]
/** The same by skill, as a factor. */
export const CHANNELS_BY_SKILL: SkillCurve = [
  [1, 0.5],
  [30, 0.65],
  [50, 0.85],
  [80, 1.1],
  [99, 1.2],
  [124, 1.35],
]

/** Stocks outside their own field that a trader follows while it has nothing for them, by skill. */
export const AWAY_WATCH: SkillCurve = [
  [1, 2],
  [20, 4],
  [50, 9],
  [70, 14],
  [99, 20],
  [124, 25],
]
/** What is left of their skill out there. A veteran knows how little they know, and still sees more. */
export const AWAY_SKILL: SkillCurve = [
  [1, 0.6],
  [50, 0.75],
  [99, 0.88],
]

/** Chance to notice each option at all. */
export const NOTICE_CHANCE: SkillCurve = [
  [1, 0.15],
  [10, 0.25],
  [20, 0.35],
  [30, 0.45],
  [50, 0.65],
  [70, 0.8],
  [99, 0.96],
  // Only masters get past 99, see `getSkillCeiling`.
  [139, 0.975],
]

/** How long a trader studies something before the order, compared with the usual time. */
export const LOOK_PATIENCE: SkillCurve = [
  [1, 0.7],
  [50, 1],
  [99, 1],
]

/** Chance per day that an analyst hears of an event that is about to happen. */
export const EARLY_NEWS_CHANCE: SkillCurve = [
  [1, 0.0003],
  [20, 0.002],
  [50, 0.008],
  [70, 0.017],
  [99, 0.037],
  // Only masters get past 99, see `getSkillCeiling`.
  [139, 0.042],
]

/**
 * How far someone falls for a temptation, such as a stock that everyone talks
 * about. 1 = takes it at face value.
 */
export const TEMPTATION: SkillCurve = [
  [1, 1],
  [10, 0.7],
  [20, 0.45],
  [30, 0.3],
  [50, 0.12],
  [70, 0.04],
  [99, 0.015],
  // Only masters get past 99, see `getSkillCeiling`.
  [139, 0.009],
]

/**
 * How fast a leader can grow a company without trouble, per year. It counts for
 * shrinking too.
 */
export const HANDLED_GROWTH: SkillCurve = [
  [1, 0.03],
  [20, 0.07],
  [50, 0.15],
  [70, 0.25],
  [99, 0.45],
]

/**
 * Most of their budget that a trader puts into one asset, by risk control. Less
 * means steadier results.
 */
export const POSITION_SHARE: SkillCurve = [
  [1, 0.6],
  [20, 0.45],
  [50, 0.33],
  [99, 0.25],
  // Only masters get past 99, see `getSkillCeiling`.
  [139, 0.23],
]

/**
 * How much money a trader handles well, by the average of their skills. It counts on top of
 * their job and level, so a beginner can neither win nor lose much for the firm.
 */
export const BOOK_BY_SKILL: SkillCurve = [
  [1, 0.1],
  [20, 0.18],
  [35, 0.3],
  [50, 0.42],
  [70, 0.6],
  [99, 1],
]

/**
 * How much of the usual lesson somebody still takes from gear, the office and what happens
 * at work, by LEVEL. A beginner learns from everything. A veteran has seen most of it, so
 * from there on it is their own time that counts, and good gear gets newcomers there quickly.
 */
export const LESSON_BY_LEVEL: SkillCurve = [
  [15, 1],
  [25, 0.4],
  [40, 0.13],
  [60, 0.06],
  [99, 0.03],
  [200, 0.02],
  [300, 0.015],
]

/**
 * How much more a trader handles than at level 1, by LEVEL. This sets the pace of the whole
 * trading firm: money that nobody handles earns nothing, and a market year is over in
 * minutes, so whatever grows with the money itself would run away within an hour. The first
 * levels come within minutes and count little, and it never ends.
 */
export const BOOK_BY_LEVEL: SkillCurve = [
  [1, 1],
  [10, 1.3],
  [20, 1.8],
  [35, 3.4],
  [50, 5.5],
  [70, 7.4],
  [99, 9],
  [150, 10],
  [300, 12],
]

/**
 * How much more a trader handles for investors and clients than for the firm, by LEVEL. A
 * beginner handles no more, because it takes experience to stay calm with money of others.
 */
export const OTHERS_BOOK_BY_LEVEL: SkillCurve = [
  [5, 1],
  [10, 2],
  [20, 3],
  [30, 4],
  [50, 6],
  [99, 8],
]

/**
 * Most of an account that a risk officer lets its traders put into one asset. A weak
 * officer cannot hold them back.
 */
export const RISK_LIMIT: SkillCurve = [
  [1, 0.6],
  [20, 0.3],
  [50, 0.14],
  [99, 0.09],
  // Only masters get past 99, see `getSkillCeiling`.
  [139, 0.08],
]

/** Lines that somebody with this level runs well. The levels take about 0, 1.5, 8, 21, 43, 74, 168 and 390 hours. */
export const LINES_BY_LEVEL: SkillCurve = [
  [1, 6],
  [10, 10],
  [20, 14],
  [30, 18],
  [40, 24],
  [50, 31],
  [70, 50],
  [99, 100],
]
/** The same by skill, as a factor. */
export const LINES_BY_SKILL: SkillCurve = [
  [1, 0.7],
  [30, 1],
  [99, 1.5],
]

/** Plants that somebody with this level guides well: the manager of the main plant, or the leader of a region. */
export const PLANTS_BY_LEVEL: SkillCurve = [
  [1, 1],
  [20, 2],
  [40, 3],
  [70, 5],
  [99, 8],
]

/** How much ordinary workers get done under a manager. 1 = normal. */
export const LEADERSHIP: SkillCurve = [
  [1, 0.8],
  [10, 0.88],
  [20, 0.95],
  [30, 1],
  [50, 1.08],
  [70, 1.15],
  [99, 1.25],
]

/**
 * How much work gets done in all plants of a region, by who leads it. This comes on top of
 * the bosses in each plant, so a better leader always counts.
 */
export const REGION_LEADERSHIP: SkillCurve = [
  [1, 1],
  [30, 1.01],
  [50, 1.03],
  [70, 1.055],
  [99, 1.1],
]

/** Share of newly hired workers who are trained already, by who picks them. */
export const TRAINED_HIRES: SkillCurve = [
  [1, 0],
  [20, 0.05],
  [50, 0.2],
  [70, 0.5],
  [99, 0.9],
]

/** Trucks that a logistics officer needs for the same goods. 1 = as planned. */
export const FREIGHT_NEED: SkillCurve = [
  [1, 1.35],
  [10, 1.22],
  [20, 1.1],
  [30, 1.03],
  [50, 0.96],
  [70, 0.87],
  [99, 0.75],
]

/** What a course costs per person under a training officer. 1 = the normal price. */
export const COURSE_PRICE: SkillCurve = [
  [1, 1.6],
  [20, 1.3],
  [50, 1],
  [70, 0.7],
  [99, 0.4],
]

/**
 * Share of every order that a trader loses by clumsy timing, by execution. Luck
 * cannot hide it, so it is what makes the first levels felt.
 */
export const ORDER_SLIP: SkillCurve = [
  [1, 0.04],
  [10, 0.02],
  [20, 0.008],
  [30, 0.0025],
  [50, 0.0004],
  [70, 0],
]

/** Chance per market day that a head of a subsidiary visits another company of the group. */
export const VISIT_CHANCE: SkillCurve = [
  [1, 0.002],
  [20, 0.004],
  [50, 0.007],
  [70, 0.009],
  [99, 0.012],
]

/** How much a visit brings, as a share of what the best could do. */
export const VISIT_SKILL: SkillCurve = [
  [1, 0.1],
  [20, 0.2],
  [50, 0.5],
  [70, 0.7],
  [99, 1],
]

/** Chance per market day that a training officer finds a talent among very many workers. */
export const TALENT_CHANCE: SkillCurve = [
  [1, 0.0006],
  [20, 0.0012],
  [50, 0.0022],
  [70, 0.003],
  [99, 0.0042],
]

/** Into how many parts a desk leader divides their attention, by level. */
export const LEADER_ATTENTION: SkillCurve = [
  [1, 4],
  [30, 6],
  [60, 8],
  [99, 10],
]

/** Into how many parts an analyst divides their time, by level. */
export const ADVICE_ATTENTION: SkillCurve = [
  [1, 3],
  [20, 5],
  [60, 8],
  [99, 10],
]

/** Into how many parts a risk officer divides their attention, by level. */
export const WATCH_ATTENTION: SkillCurve = [
  [1, 4],
  [30, 6],
  [60, 8],
  [99, 10],
]

/** Into how many parts an office manager divides their time for people, by level. */
export const OFFICE_ATTENTION: SkillCurve = [
  [1, 4],
  [30, 6],
  [60, 8],
  [99, 10],
]

/** Into how many parts a dealmaker divides their time, by level. */
export const DEAL_ATTENTION: SkillCurve = [
  [1, 4],
  [30, 6],
  [60, 8],
  [99, 10],
]

/** Into how many parts a systems engineer divides their time, by level. */
export const ENGINEER_ATTENTION: SkillCurve = [
  [1, 4],
  [30, 6],
  [60, 8],
  [99, 10],
]

/** Into how many parts a client manager divides their time, by level. */
export const CLIENT_ATTENTION: SkillCurve = [
  [1, 4],
  [30, 6],
  [60, 8],
  [99, 10],
]

/**
 * What a client manager expects from a trader, by skill: gain per year on the money that they
 * invest. It is what they make in later years.
 * The first years of a game bring twice as much. It changes nothing about the trades.
 */
export const CLIENT_GAIN: SkillCurve = [
  [1, 0],
  [20, 0.03],
  [35, 0.055],
  [50, 0.08],
  [70, 0.105],
  [99, 0.12],
]

/** Into how many parts an HR manager divides their time, by level. */
export const HR_ATTENTION: SkillCurve = [
  [1, 4],
  [30, 6],
  [60, 8],
  [99, 10],
]

/** Chance per market day that a manager without a big order finds customers for one. */
export const BIG_ORDER_CHANCE: SkillCurve = [
  [1, 0.002],
  [20, 0.003],
  [50, 0.0045],
  [70, 0.006],
  [99, 0.008],
]

/** What an extra shift makes on top, as a share of what the lines make, by the skill of the floor manager. */
export const SHIFT_OUTPUT: SkillCurve = [
  [1, 0.12],
  [20, 0.17],
  [50, 0.24],
  [70, 0.29],
  [99, 0.35],
]

/** How much research gets out of its money. 1 = normal. */
export const RESEARCH_SPEED: SkillCurve = [
  [1, 0.6],
  [20, 0.75],
  [50, 1],
  [70, 1.2],
  [99, 1.5],
]

/** What a head of production adds to the costs of a subsidiary, as a share of them. */
export const PRODUCTION_COSTS: SkillCurve = [
  [1, 0.03],
  [20, 0.015],
  [50, 0],
  [70, -0.01],
  [99, -0.025],
]

/**
 * What the owner saves on everything it buys from a subsidiary, by the skill of the CEO.
 * A bad one sends the wrong parts too late.
 */
export const SUPPLY_SAVING: SkillCurve = [
  [1, -0.08],
  [20, -0.03],
  [35, 0],
  [50, 0.03],
  [70, 0.06],
  [99, 0.1],
]

/** The part of extra money that does what it should, by the skill of the CEO who spends it. */
export const MONEY_WELL_SPENT: SkillCurve = [
  [1, 0.3],
  [30, 0.5],
  [50, 0.7],
  [70, 0.85],
  [99, 1],
]
