import type { GameSpeed } from '../types/game'

/** Tuning constants. Balance changes belong here, not in engine code. */

// Time. One market day is one real second at 1x.
export const TICKS_PER_SECOND = 20
export const TICK_DT = 1 / TICKS_PER_SECOND
export const TICKS_PER_DAY = 20
export const DAYS_PER_YEAR = 252
export const TICKS_PER_YEAR = TICKS_PER_DAY * DAYS_PER_YEAR
export const SECONDS_PER_YEAR = TICKS_PER_YEAR / TICKS_PER_SECOND
export const GAME_SPEEDS: readonly GameSpeed[] = [0, 1, 2, 5]

// Runtime loop.
export const UI_FPS = 10
export const AUTOSAVE_INTERVAL_MS = 10_000
/** Most real time simulated in one go, e.g. after a throttled background tab. */
export const MAX_CATCH_UP_SECONDS = 120

// Economy.
export const STARTING_CASH = 20_000
export const BASE_FEE_RATE = 0.001
export const BASE_SLIPPAGE_RATE = 0.0005

// Market.
/** Pull toward basePrice per year. Higher = shorter swings. */
export const MEAN_REVERSION_PER_YEAR = 2
/** Annualised volatility of the moves that all stocks share, at beta 1. */
export const MARKET_VOLATILITY = 0.12
export const PRICE_FLOOR_MULT = 0.05
export const PRICE_CEILING_MULT = 20
export const HISTORY_INTERVAL_TICKS = TICKS_PER_DAY
export const HISTORY_LENGTH = 60

// Events and journal.
/** Each event draws its strength evenly between the two. */
export const EVENT_MIN_STRENGTH = 0.5
export const EVENT_MAX_STRENGTH = 1.5
/**
 * How much of an event's price move comes early. 0 = evenly over its length. At 3,
 * a third of it is done after a tenth of the time, and the rest still trickles in.
 */
export const EVENT_FRONT_LOAD = 3
/** Events cannot push revenue or margin past this many times its start, or below 1 / this. */
export const EVENT_COMPANY_RANGE = 2
export const JOURNAL_LENGTH = 200
/** Older stories that the news page lists. */
export const NEWS_LENGTH = 30

// Staff.
export const MIN_SKILL = 1
export const MAX_SKILL = 99
export const MAX_STAFF_LEVEL = 10
export const STAFF_XP_PER_SECOND = 1
/** XP from level n to n + 1 is this times n ^ XP_LEVEL_EXPONENT. */
export const XP_BASE = 90
export const XP_LEVEL_EXPONENT = 1.5
export const SKILL_GAIN_PER_LEVEL = 3
export const PRIMARY_SKILL_GAIN_PER_LEVEL = 6
export const SALARY_RAISE_PER_LEVEL = 0.08
/** How unsure the guess of a new person's potential is, in skill points. */
export const POTENTIAL_GUESS_WIDTH = 30
/** From this level on, everyone knows how far a person can grow. */
export const POTENTIAL_KNOWN_LEVEL = 5
/** For every level after the first. */
export const SKILL_POINTS_PER_LEVEL = 1
/** Price of forgetting a branch, in minutes of salary per point in it. */
export const RESET_COST_SALARY_MINUTES = 30

// Morale and burnout. Rates are per second.
export const STARTING_MORALE = 0.75
export const MORALE_DRIFT_RATE = 1 / 60
export const MORALE_TARGET_WORKING = 0.8
export const MORALE_TARGET_RESTING = 0.95
export const MORALE_TARGET_UNPAID = 0.05
/** Taken off the working target at full burnout. */
export const MORALE_BURNOUT_PENALTY = 0.4
/** Fresh to burned out in about 11 minutes at good morale. */
export const BURNOUT_RATE = 1 / 900
/** Added to the burnout rate at zero morale, as a share of it. */
export const LOW_MORALE_BURNOUT = 1
export const BURNOUT_RECOVERY_RATE = 1 / 120
/** Someone who burned out returns to work at this level. */
export const BURNOUT_RETURN_LEVEL = 0.3
/** From here on a person looks stressed in the UI. */
export const BURNOUT_WARNING_LEVEL = 0.7
/** Share of output left at zero morale, and lost at full burnout. */
export const MIN_MORALE_OUTPUT = 0.6
export const BURNOUT_OUTPUT_LOSS = 0.5

// Trading desk. Each trader makes at most one trade per market day.
/** How far ahead traders look, in market days. */
export const DESK_HORIZON_DAYS = 60
/** Yearly return that idle money is worth. Below it, they would rather sell. */
export const DESK_HURDLE_ANNUAL = 0.1
/** A guess of an expected move is off by a share of this, set by skill. */
export const DESK_JUDGMENT_SCALE = 0.6
/** How tempting a recent rise is. 1 = a 10% rise looks like 10% more to come. */
export const DESK_HYPE_SCALE = 4
/** Share of an account's money that a new trader may invest. */
export const DEFAULT_BUDGET_SHARE = 0.5
/** Smallest purchase, in dollars. */
export const MIN_DESK_ORDER = 100
export const DESK_LOG_LENGTH = 40
/** Share of the gap to top skill that a top analyst closes for a trader. */
export const RESEARCH_MAX_BOOST = 0.5

// Automation.
/** Ticks between two checks of the rules at normal automation speed. */
export const AUTOMATION_CHECK_INTERVAL_TICKS = 2 * TICKS_PER_DAY
export const MAX_AUTOMATION_RULES = 12
export const MAX_RULE_COOLDOWN_TICKS = TICKS_PER_YEAR
export const AUTOMATION_LOG_LENGTH = 30
/** Smallest order a rule places, in dollars. */
export const MIN_RULE_ORDER = 10

// Office and equipment.
/** Share of everything paid for an item that selling it returns. */
export const EQUIPMENT_RESALE_SHARE = 0.5

// Goods and companies.
/** Goods never get further from their normal price than this many times, up or down. */
export const GOOD_PRICE_RANGE = 5
/**
 * Share of today's unusual prices of goods that investors expect to last. The rest
 * passes before it changes what a company is worth.
 */
export const GOOD_PRICE_PERSISTENCE = 0.15
/** A product is at most this much better than its worst key input. 0 = both need the same level. */
export const QUALITY_STEP = 1
/** Only a safety net for broken saves. Research should get so hard that nobody comes near it. */
export const MAX_QUALITY = 1_000
/** Yearly wage of a newly hired worker at normal wages. It sets how many a company needs. */
export const WORKER_WAGE_ANNUAL = 50_000

// Officers.
/** Days between two decisions of a department. */
export const HIRING_INTERVAL_DAYS = 5
export const TRAINING_INTERVAL_DAYS = 10
/** Sizes of the changes that a hiring officer considers, as shares of all workers. */
export const HIRING_STEPS: readonly number[] = [0.01, 0.03, 0.1, 0.25]
/** How far ahead an officer counts what a change brings. */
export const HIRING_HORIZON_DAYS = 120
export const TRAINING_HORIZON_DAYS = 504
/** One-time costs per person, as shares of their yearly wage. */
export const HIRE_COST = 0.03
export const SEVERANCE_COST = 0.06
/** How impressive an advanced course looks. 1 = worth its price, whatever it brings. */
export const COURSE_APPEAL = 1.5

// Joining and leaving the stock market.
/** First price of one share. The number of shares follows from the company's size. */
export const IPO_SHARE_PRICE = 20
/** Young stocks swing more than most. */
export const IPO_VOLATILITY = 0.5
export const IPO_BETA = 1.2
/** Market days with a loss after which a company closes. */
export const BANKRUPTCY_LOSS_DAYS = 252
