import type { AssignmentScope, GameSpeed } from '../types/game'
import { goalPrice } from './money'
import { CLOCK, PACE, lasts, lastsTicks, timesPerYear } from './pace'

/** Tuning constants. Balance changes belong here, not in engine code. */

// Time. How long things take is in `pace.ts`.
export const TICKS_PER_SECOND = CLOCK.ticksPerSecond
export const TICK_DT = 1 / TICKS_PER_SECOND
export const TICKS_PER_DAY = CLOCK.ticksPerDay
export const DAYS_PER_YEAR = CLOCK.daysPerYear
export const TICKS_PER_YEAR = TICKS_PER_DAY * DAYS_PER_YEAR
export const SECONDS_PER_YEAR = TICKS_PER_YEAR / TICKS_PER_SECOND
export const GAME_SPEEDS: readonly GameSpeed[] = [0, 1]
/** With `?dev` in the address, to test the balance faster. */
export const DEV_GAME_SPEEDS: readonly GameSpeed[] = [0, 1, 2, 5]

// Runtime loop.
export const UI_FPS = 10
/** Nobody sees a hidden page. This only keeps the game from falling behind. */
export const HIDDEN_FPS = 1
export const AUTOSAVE_INTERVAL_MS = 10_000
/** Most real time simulated in one go, e.g. after a throttled background tab. */
export const MAX_CATCH_UP_SECONDS = 120

// AFK mode.
/** Of what everyone earns at the usual pace while the player is here, after costs. */
export const AFK_EARNING_SHARE = 0.5
/** Of the XP that work brings while the player is here. */
export const AFK_LEARNING_SHARE = 0.5
/** What people earn is their average over about this many market days. */
export const AFK_PACE_DAYS = 2 * DAYS_PER_YEAR
/** A shorter time in AFK mode is not worth a briefing. */
export const AFK_BRIEFING_SECONDS = 60

// Economy.
export const STARTING_CASH = goalPrice('first', 'long', 0.4)
export const BASE_FEE_RATE = 0.001
export const BASE_SLIPPAGE_RATE = 0.0005

// Market.
/** Pull toward what investors think a stock is worth, per year. Higher = shorter swings. */
export const MEAN_REVERSION_PER_YEAR = 2
/**
 * How much of a stock's volatility is pure chance. The rest has to come from causes,
 * such as reports, events and regimes.
 */
export const PRICE_NOISE = 0.1
/** Moves are remembered for about this many days, to tell what moved a price. */
export const PRICE_MOVES_DAYS = lasts('medium', 0.6)
/** How often a fund looks which stocks fit its rule by now. */
export const FUND_REVIEW_DAYS = 60
/** Annualised volatility of the moves that all stocks share, at beta 1. */
export const MARKET_VOLATILITY = 0.12
export const PRICE_FLOOR_MULT = 0.05
/** Only a safety net, because a young company can grow a lot. */
export const PRICE_CEILING_MULT = 500
export const HISTORY_INTERVAL_TICKS = lastsTicks('moment')
export const HISTORY_LENGTH = 60
/**
 * How much dearer a stock gets when the game's accounts hold every share, as a log.
 * An order pays for the part of that way that it goes.
 */
export const SCARCITY = 0.6

// Events and journal.
/** Each event draws its strength evenly between the two. */
export const EVENT_MIN_STRENGTH = 0.5
export const EVENT_MAX_STRENGTH = 1.5
/**
 * An event builds up, is strongest after 1 / this of its length, and then fades. So a
 * large one is felt for minutes, and nobody loses half of everything at once.
 */
export const EVENT_PEAK = 4
/**
 * How much of its price move an event does, by whom it hits. News about one company may
 * move its price sharply, but the whole market stays calm.
 */
export const EVENT_REACH_MOVE = { market: 0.8, sector: 1.2, company: 1 } as const
/** Events cannot push revenue or margin past this many times its start, or below 1 / this. */
export const EVENT_COMPANY_RANGE = 2
/** Events are decided this long before they happen, so that analysts can hear of them. */
export const EVENT_LEAD_DAYS = lasts('short')
/** From one question to the next in the same world, so that events never keep the player busy. */
export const CHOICE_PAUSE_DAYS = lasts('medium', 1.5)
/** How long the result of a decision stays in view. */
export const CHOICE_RESULT_DAYS = lasts('short')
/** False stories that go around in the whole world. Only some analysts hear and believe them. */
export const RUMOURS_PER_YEAR = timesPerYear('short', 0.35)
/** How good a rumour sounds, compared with what believing it costs. */
export const RUMOUR_APPEAL = 2.5
/** How many moments of the player are kept, and as many of the wide world. */
export const JOURNAL_LENGTH = 200
/** A shorter absence is not worth a briefing. */
export const BRIEFING_MIN_DAYS = 60
/** Without a click, a key or scrolling for this long, the player gets a briefing. The game goes on. */
export const BRIEFING_IDLE_SECONDS = PACE.medium.seconds
/** How much a briefing says at most. */
export const BRIEFING_HIGHLIGHTS = 6
/** How many things that need the player are shown at once. */
export const NEEDS_SHOWN = 5
/** A trader who lost this share of the account since the last briefing is worth a decision. */
export const BRIEFING_LOSS_SHARE = 0.01
/** Burnout below which a resting person may as well work again. */
export const BRIEFING_RESTED_LEVEL = 0.05
/** Older stories that the news page lists. */
export const NEWS_LENGTH = 30

// Staff.
export const MIN_SKILL = 1
export const MAX_SKILL = 99
/** Skills of the staff of the trading firm go on to here. Above `MAX_SKILL` they count softly, see `engine/mastery.ts`. */
export const MAX_STAT = 300
/** The eras of levels of the staff. A later era, or a higher cap, is one more row here. */
export const ERA_LEVEL_CAPS = [
  { name: 'Core', to: MAX_SKILL },
  { name: 'Veteran', to: 199 },
  { name: 'Master', to: 299 },
  { name: 'Legend', to: 300 },
] as const
/** The level of everyone in the game who learns, not only of the staff. */
export const MASTER_LEVEL = 99
/** People of the trading firm go on after that: levels to the last era, and skills too, see `MAX_STAT`. */
export const MAX_STAFF_LEVEL = ERA_LEVEL_CAPS[ERA_LEVEL_CAPS.length - 1]!.to
/** Return of a trade that counts as a big win or a big loss. */
export const BIG_WIN = 0.13
export const BIG_LOSS = 0.07
/** Shares that count as a good day in the factory: of the orders filled, and of the plant clean. */
export const FULL_DELIVERY = 0.97
export const CLEAN_PLANT = 0.9
export const STAFF_XP_PER_SECOND = 1
/** XP from level n to n + 1 is this times n ^ XP_LEVEL_EXPONENT. */
export const XP_BASE = 110
export const XP_LEVEL_EXPONENT = 1.4
/** Skill from the first level up. Later ones bring less: this times level ^ -SKILL_GAIN_FADE. */
export const SKILL_GAIN_PER_LEVEL = 2
export const PRIMARY_SKILL_GAIN_PER_LEVEL = 4
export const SKILL_GAIN_FADE = 0.5
/** Every level adds this share of the wage at level 1. */
export const SALARY_RAISE_PER_LEVEL = 0.08
/** How unsure the guess of a new person's potential is, in skill points. */
export const POTENTIAL_GUESS_WIDTH = 50
/** Days of working together until it is clear how far somebody can grow. */
export const POTENTIAL_FULL_DAYS = lasts('long', 3)
/** What a talk with someone who knows people is worth for that, in the same days: the usual one, and more for skill. */
export const POTENTIAL_TALK_DAYS = lasts('moment', 3)
export const POTENTIAL_TALK_SKILL_DAYS = lasts('short', 1.5)
/** Up to this level each one brings a skill point. */
export const EARLY_POINT_LEVELS = 10
/** After that, a point comes every so many levels. */
export const LATE_POINT_INTERVAL = 5
/** Skill points for the last step of a branch. */
export const MASTERY_COST = 5
/** What teaching a colleague costs, as a share of the teacher's own output. */
export const TEACHING_EFFORT = 0.1
/** What a critical trade brings on top, as a share of what is sold. */
export const CRITICAL_TRADE_GAIN = 0.03
/** How often there is an occasion for a good day, once per market day. */
export const GOOD_DAY_CHANCE = 0.2
export const GOOD_DAY_FROM_BURNOUT = 0.4
/** How much burnout a good day takes away. */
export const GOOD_DAY_RELIEF = 0.15
/** Price of forgetting a branch, in minutes of salary per point in it. */
export const RESET_COST_SALARY_MINUTES = 30
/** How many branches people learn on their own, when the player has made no plan. Two are what a master can pay for. */
export const USUAL_PLAN_BRANCHES = 2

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
/**
 * How fast a single person burns out next to someone in a team of `CLOSE_TEAM_SIZE`. A small
 * firm stands still while its only trader rests, so it gets there step by step.
 */
export const ALONE_BURNOUT = 0.15
export const CLOSE_TEAM_SIZE = 8
/** Added to the burnout rate at zero morale, as a share of it. */
export const LOW_MORALE_BURNOUT = 1
export const BURNOUT_RECOVERY_RATE = 1 / 120
/** Someone who burned out returns to work at this level. */
export const BURNOUT_RETURN_LEVEL = 0.3
/** From here on a person looks stressed in the UI. */
export const BURNOUT_WARNING_LEVEL = 0.7
/** People go for a break at this burnout, unless the player sets something else. */
export const DEFAULT_BREAK_AT = 0.5
/** And they come back at this one. The earliest break leaves some time to work. */
export const BREAK_RETURN_LEVEL = 0.1
export const MIN_BREAK_AT = 0.2
/** Share of output left at zero morale, and lost at full burnout. */
export const MIN_MORALE_OUTPUT = 0.6
export const BURNOUT_OUTPUT_LOSS = 0.5

// Trading desk.
/** How far ahead traders look, in market days. */
export const DESK_HORIZON_DAYS = lasts('medium', 0.3)
/** Yearly return that idle money is worth. Below it, they would rather sell. */
export const DESK_HURDLE_ANNUAL = 0.12
/** The same over the time that traders look ahead. */
export const DESK_HURDLE = (DESK_HURDLE_ANNUAL * DESK_HORIZON_DAYS) / DAYS_PER_YEAR
/** Days ahead at which great traders work out the prices of goods, as parts of `DESK_HORIZON_DAYS`. */
export const CHAIN_STEPS = [0.1, 0.25, 0.5, 1]
/** What follows from it for a stock counts from here on. Less is not worth a thought. */
export const SMALLEST_CHAIN = 0.01
/** What is at stake in a trade, as a share of its money, for what a trader is drawn to. */
export const DESK_JUDGMENT_SCALE = 0.4
/** How far off traders add up what they know, as a share of the price, set by skill. */
export const OPINION_ERROR = 0.25
/** Mistakes of one kind after which half of what they can teach is learned. */
export const MISTAKE_HALF = 6
/** Part of the gap to top skill that many mistakes close, for what they were about. */
export const MISTAKE_SKILL = 0.4
/** Part of a trap that somebody no longer falls for after many mistakes. */
export const MISTAKE_TRAP = 0.7
/** Expecting this much too much is worth thinking about after a loss. */
export const SMALLEST_MISTAKE = 0.02
/** How long an opinion lasts that somebody took their time for. */
export const OPINION_DAYS = lasts('short')
/** How long a first impression lasts. Longer, and they would study the same bad idea again and again. */
export const IMPRESSION_DAYS = lasts('moment', 2)
/** A trade of the usual size needs a trader who is sure and expects this much more than from idle money. */
export const SIZE_EDGE = 0.04
/** The smallest and the largest trade, as a part of the usual size. */
export const SIZE_RANGE: readonly [number, number] = [0.5, 2.5]
/** With no more of their budget free than this, a trader compares each trade with the best new idea. */
export const SWAP_FREE_SHARE = 0.15
/** How much of the lead of a new idea counts before they give up a trade for it. */
export const SWAP_TRUST = 0.7
/** How tempting a recent rise is. 1 = a 10% rise looks like 10% more to come. */
export const DESK_HYPE_SCALE = 4
/** Share of the cash outside the reserve, plus their own trades, that a new trader may invest. */
export const DEFAULT_BUDGET_SHARE = 0.5
/** Smallest purchase, in dollars. */
export const MIN_DESK_ORDER = 100
/** Assets that a field needs to bring the usual number of new chances, see `FOCUS_FRESH_CHANCES`. */
export const USUAL_WATCHLIST = 60
/** After how many market days a trader decides anew whether to follow an asset. */
export const WATCHLIST_DAYS = lasts('medium', 0.5)
/**
 * Most things that a trader studies at the same time in this game. How many of them somebody
 * manages follows from level, skill and `channelMult`. 1 switches it off for all.
 */
export const THOUGHTS_AT_ONCE: number = 3
/** Nobody ever studies more than this, whatever is asked for. */
export const MOST_THOUGHTS = 4
/** All extra decisions of the whole firm on one market day, so that a large firm stays fast. */
export const EXTRA_THOUGHTS_PER_DAY = 12
/** How long a trader studies something before the order, by `LOOK_PATIENCE`. */
export const LOOK_DAYS = lasts('short', 0.6)
/** With all their money idle it takes only this part of it, so that a new firm gets going. */
export const FIRST_LOOK_SHARE = 0.3
/** An intern who has never held anything studies their first purchase in this part of the time, so that minute one shows something. */
export const FIRST_BUY_SHARE = 0.5
/** A look takes up to this much longer or shorter, by chance. */
export const LOOK_SPREAD = 0.4
/** For how long after a trade somebody has second thoughts about the opposite one. */
export const SECOND_THOUGHT_DAYS = lasts('short', 2)
/** How much more a sale has to promise right after the purchase, as a share of the price. */
export const DOUBT_TO_SELL = 0.08
/** The same for buying back what they have just sold, which looks more like a mistake. */
export const DOUBT_TO_BUY = 0.3
/** For how long somebody remembers that they studied something and left it. By then they think anew. */
export const TURNED_DOWN_DAYS = OPINION_DAYS
/** How much more a first impression of it has to promise before they study it again, as a share of the price. */
export const DOUBT_AFTER_NO = 0.3
/** Whoever finds no trade for this long starts to settle for less, and does so fully after the second time. */
export const QUIET_DAYS = { from: lasts('short', 2), full: lasts('medium', 0.5) } as const
/** The part of the hurdle and of their caution that they give up then. */
export const QUIET_EASE = 0.5
/** What such a trade is, as a part of what they would put into a good one. */
export const QUIET_SIZE = 0.5
/** How long their own field may have nothing for them until they also look at other stocks. That is about two searches in vain. */
export const AWAY_DAYS = lasts('short', 0.5)
/** What a trade outside their own field is, as a part of what they would put into one at home. */
export const AWAY_SIZE = 0.6
/** The most trades out there at a time, by skill from the worst to the best. */
export const AWAY_MOST = { least: 1, best: 3 } as const
/** A move of this size since then is news, and nobody doubts any more. */
export const NEWS_MOVE = 0.05
/** After this time a memory of a stock is half as strong. */
export const MEMORY_HALF_DAYS = lasts('long', 1)
/** Return of a trade that nobody forgets for a long time. Smaller ones from `BIG_WIN` and `BIG_LOSS` on leave less. */
export const MEMORY_FULL = { win: 0.4, loss: 0.25 } as const
/** Whatever is weaker than this is forgotten. */
export const MEMORY_GONE = 0.1
/** How many stocks somebody remembers at a time. */
export const MEMORIES_KEPT = 5
/** The leaning of the strongest memory, for a usual person without any skill. */
export const MEMORY_PULL = 1
/** The part of it that other stocks of the same industry get. */
export const MEMORY_INDUSTRY = 0.3
/** How much people take things to heart, from those who let go easily to those who never do. */
export const MEMORY_HEART = { least: 0.5, most: 1.5 } as const
/** How much a full leaning of their character changes it. */
export const MEMORY_CHARACTER = 0.5
/** The part of it that top risk control leaves behind. */
export const MEMORY_CALM = 0.7
/** Who finds nothing worth the money searches again after this. */
export const LOOK_AGAIN_DAYS = lasts('short', 0.3)
/** How often traders check for news that cannot wait, and how large the move has to be. */
export const SUDDEN_CHECK_DAYS = lasts('moment')
export const SUDDEN_MOVE = 0.08
/** For a day trader, who does not want to miss anything. */
export const SMALL_SUDDEN_MOVE = 0.02
/** A trade that has lost this much is all that `comeback` is about. Half of it counts half. */
export const COMEBACK_LOSS = 0.05
export const DESK_LOG_LENGTH = 40

// Calls and puts. See `docs/options.md`.
/** How long one runs. The same time that traders look ahead, so that their opinion is about its end. */
export const OPTION_DAYS = DESK_HORIZON_DAYS
/** The most that one pays, as a share of the strike. The seller puts this aside. */
export const OPTION_MOST_PAID = 0.3
/**
 * The part of what will really move a price that the seller sees, over `DESK_HORIZON_DAYS`. Without it, everybody who knows
 * that a cheap stock tends to rise would win against them. A trader has to judge better than that.
 */
export const OPTION_SELLER_SIGHT = 0.4
/**
 * How much a trader of skill 99 gives up of a view that goes against the seller, who expects the price to go the other way.
 * Such bets look cheap, and most of them are mistakes of the buyer. Beginners fall for them, and good traders get suspicious.
 */
export const OPTION_SUSPICION = 0.95
/** What the seller takes on top of the fair price, and takes off when they buy one back. */
export const OPTION_MARGIN = 0.1
/** How the seller guesses the swing of a price: a base for news and reports, and this much of its small steps. Measured over 180 days. */
export const OPTION_SWING = { least: 0.09, weight: 1.4, most: 0.6, unknown: 0.2, points: 10 } as const
/** Smaller expected moves are nothing for a call or put at first sight. */
export const OPTION_MIN_MOVE = 0.06
/** The usual premium, as a share of what a trader may invest. */
export const OPTION_SIZE = 0.03
/** The most in premiums: of the worth of the firm, of what a trader may invest, and in one company of the worth of the firm. And the most that the seller puts aside for this firm, of its worth. */
export const OPTION_LIMITS = { firm: 0.1, trader: 0.15, company: 0.03, collateral: 0.4 } as const
/** Market days in which the same hype, rumour or sale of one asset counts once as proof for a perk. */
export const PROOF_SAME_DAYS = lasts('medium')
/** What people of the firm bring lately is their average over about this many market days. */
export const REPORT_MEMORY_DAYS = lasts('medium', 3)
/** Before that, a few lucky trades say nothing about somebody. */
export const REPORT_MIN_DAYS = lasts('medium', 0.5)
/** And this many results have to be in. */
export const MIN_REPORT_CALLS = 3
/** How strongly helpers lean when they pick whom to help, and how much of it is about how good somebody is. The rest is about how much they get already. */
export const HELP_PULL = 3
export const HELP_RANK = 0.35
// The desk leader. See `backing.ts`.
/** How long until they look at the desk again. */
export const DESK_LEADER_REVIEW_DAYS = lasts('short', 0.6)
/** Nobody can use more than this share of their attention. */
export const LEADER_MOST = 0.5
/** What one part of their attention does at top skill: weight when the money is split, and money handled well. */
export const LEADER_MONEY = 1
export const LEADER_BOOK = 0.25
/** Attention goes cold until the leader comes by again. With twice as many looks it does 2 to the power of this more. */
export const LEADER_FRESH = 0.5
/** How much faster somebody learns with all of the attention of a perfect leader. The first part does the most. */
export const LEADER_XP = 0.8
/** How much a leader falls for someone who is lucky or unlucky at the moment. */
export const LEADER_LUCK = 3
/** Chance of a special moment at each look, compared with other occasions, and how much rest it is worth. */
export const LEADER_WORDS_SHARE = 0.5
export const LEADER_WORDS_RELIEF = 0.15
// What analysts do with their time. See `advice.ts`.
/** How long until they think again about whom they help. */
export const ADVICE_REVIEW_DAYS = lasts('short', 0.6)
/** What parts of the attention are worth: this times parts / (parts + half). Two parts are worth 1. */
export const ADVICE_HALF = 1.5
export const ADVICE_PEAK = (2 + ADVICE_HALF) / 2
/** What it does when two know each other well, and how many days of full attention that takes. */
export const ADVICE_BOND = 0.15
export const ADVICE_BOND_DAYS = lasts('long')
/** As `LEADER_FRESH`. */
export const ADVICE_FRESH = 0.5
/** How much faster a trader learns with all the attention of a perfect analyst. */
export const ADVICE_XP = 0.25
/** Most of the gap to top skill that help can ever close. */
export const ADVICE_LIMIT = 0.9
/** Share of their time that analysts usually keep for news and unknown companies, and what is left of that without any. */
export const USUAL_DIGGING = 1 / 3
export const DIG_FLOOR = 0.2
/** What all their time for it seems worth, as a share of the traders' money. */
export const DIG_WORTH = 0.2
/** How strongly a taste for digging, or against it, counts. */
export const DIG_PULL = 3
/** Who loves to dig stops to want more at this share of their time. */
export const DIG_PULL_END = 0.7
/** Someone who brings this many times their wage is worth far more than it. */
export const REPORT_GREAT = 3
/** Below this share of what they handle well, a trader has too little money to work with. */
export const REPORT_SMALL_FIRM = 0.6
/** Market days for which the line about what just happened shows the same thing. */
export const HAPPENING_DAYS = 6
/** Share of the gap to top skill that a top analyst closes for a trader. */
export const RESEARCH_MAX_BOOST = 0.5

// Risk officer.
/** Share of all orders that a risk officer gets to look at. With all of them, they would be a must. */
export const RISK_CHECKED_SHARE = 0.5
/** Loss of worth that a position seems to have because it could go wrong, per unit of variance. */
export const RISK_CAUTION = 0.5
/** A position with this share of the account counts as normal. Larger ones worry more. */
export const RISK_NORMAL_SHARE = 0.1
/** Days in which no trader of the account may buy again what was closed. */
export const RISK_STOP_DAYS = lasts('medium', 0.5)
/** Days between two looks at the open trades. Closing trades all the time costs more than it saves. */
export const RISK_REVIEW_DAYS = lasts('short')
// Whom the risk officer watches. See `watching.ts`.
/** How long until an office manager thinks again about whom they look after. */
export const OFFICE_REVIEW_DAYS = lasts('short', 0.6)
/** What all the time of a perfect office manager does for one person: better work, slower to tire, or faster if pushed. */
export const OFFICE_OUTPUT = 0.12
export const OFFICE_REST = 0.8
export const OFFICE_PUSH = 0.3
/** From this burnout on nobody waits any longer for a colleague to come back. */
export const PLANNED_BREAK_END = 0.7
/** What somebody pays a minute for an empty desk. */
export const KEYS_RENT = 8

/** How long until they think again about whom they watch. */
export const WATCH_REVIEW_DAYS = lasts('short', 0.6)
/** Parts of the attention with which half of somebody's orders are checked. */
export const WATCH_HALF = 1
/** Skill, as a share, from which on a second look costs more good trades than it stops bad ones. */
export const WATCH_TRUST = 0.6
/** How far being strict or loose moves that skill. A strict officer trusts hardly anyone. */
export const WATCH_STRICT = 0.4
/** How much faster a trader learns with all the attention of a perfect officer. */
export const WATCH_XP = 0.15
/** A strict officer refuses what seems to bring less than this share of the order. A loose one lets the same loss pass. */
export const RISK_STRICT_BAR = 0.01
/** How long nobody may buy what was refused with a red stamp. */
export const RISK_STAMP_DAYS = lasts('short')
/** How many trades a fire axe closes at once. */
export const RISK_AXE_TRADES = 3
/** A trade has to be worse than idle money by this return before it is closed. */
export const RISK_STOP_BAR = 0.05
/** How far off an officer can be, compared with a trader's 0.6. They only look for danger. */
export const RISK_JUDGMENT_SCALE = 0.13
/** Yearly swings for which `RISK_LIMIT` holds as it is. Wilder assets get a lower limit. */
export const RISK_NORMAL_VOLATILITY = 0.3

// Cleanliness of the office.
/** What people manage on their own. Neither helps nor hurts. */
export const USUAL_CLEANLINESS = 0.6
/** A team up to this size keeps the office in the usual state without cleaners. */
export const SELF_CLEANING_TEAM = 8
export const PEOPLE_PER_CLEANER = 3
export const CLEANER_WAGE_PER_MINUTE = 6
/** Part of the gap to where the cleaners bring it that closes per market day. */
export const CLEANLINESS_PER_DAY = 0.05
/** Slower burnout in a spotless office compared with a filthy one, and better morale. */
export const CLEANLINESS_BURNOUT = 0.3
export const CLEANLINESS_MORALE = 0.15
/** What a spotless office is worth per person, in dollars per minute. Only guides the office manager. */
export const CLEAN_OFFICE_VALUE = 10
export const HOUSEKEEPING_REVIEW_DAYS = 10
/** How often the firm looks for gear to buy by itself. */
export const GEAR_REVIEW_DAYS = lasts('short', 0.5)
/** How well a firm without an office manager picks gear, as a skill. */
export const GEAR_SHOP_SKILL = 15
/** How much more counts what the player wants first. */
export const GEAR_WISH_WEIGHT = 4

// Who sits together, which the office manager decides.
export const SEAT_REVIEW_DAYS = 10
/** After this many days beside each other, half of what two can bring each other is there. */
export const SEAT_CLOSE_DAYS = 120
/** How much more an analyst helps the trader beside them, once they know each other. 0.5 = 50%. */
export const SEAT_RESEARCH = 0.5
/** How much faster someone learns beside a far more experienced colleague. */
export const SEAT_XP = 0.5
/** Levels between two people from which there is most to learn. */
export const SEAT_LEVELS = 15
/** What learning is worth next to better trades today, and how hard it all is to judge. Only guide the office manager. */
export const SEAT_LESSON_VALUE = 0.1
export const SEAT_SCALE = 0.2

/**
 * The most that a trader invests who may take more than they handle well, as a multiple of it. It only
 * matters to rich firms: without it, one with $1T held every share of some companies.
 */
export const STRETCH_MOST = 5

/** Traders and rules buy no more of a company once the accounts of the game hold this part of its tradable shares. */
export const MOST_OF_FLOAT = 0.25

// Rooms of large buildings. See `rooms.ts`.
/** One person thinks about their desk every so many days. */
export const ROOM_REVIEW_DAYS = lasts('moment')
/** After this many days in a room, half of what it brings is there. */
export const ROOM_SETTLE_DAYS = lasts('short', 1.5)
/** How much worse somebody who needs quiet gets per point of noise. */
export const ROOM_NOISE_LOSS = 0.06
/** How much more an analyst helps traders in the same room or next door. Some rooms add to it. */
export const ROOM_TIPS = 0.2
/** What rest and learning are worth next to better work today, when people pick a room. */
export const ROOM_REST_WORTH = 0.35
export const ROOM_XP_WORTH = 0.5
/** What somebody would lose by leaving a room that they are used to. */
export const ROOM_MOVE_WORTH = 0.04
/** How hard it is to judge a room. */
export const ROOM_SCALE = 0.1

// Pictures from above. See `eyes.ts`.
/** How long a source looks at a new industry before there is anything to compare. */
export const EYE_SETTLE_DAYS = lasts('short', 2)
/** How much of what the customers of today would do really comes true, because the rest of the world does not stand still. */
export const EYE_TRUTH = 0.55
/** Nobody expects more than this from one look at a picture. */
export const EYE_GLANCE_LIMIT = 0.4
/** How rarely traders think of the pictures on their desk, see `Clue`. */
export const PICTURE_HARDNESS = 0.4
/** How much more likely somebody follows a stock if there are pictures of it on the desk. */
export const PICTURE_WATCH = 2.5
/** How many more new chances a field with pictures brings, for people who pick what they work on. */
export const PICTURE_CHANCES = 0.3
/** Pictures count as a reason for a trade from this move on. */
export const SMALLEST_PICTURE = 0.005

// Automation.
/** Ticks between two checks of the rules at normal automation speed. */
export const AUTOMATION_CHECK_INTERVAL_TICKS = 2 * TICKS_PER_DAY
export const MAX_AUTOMATION_RULES = 12
/** What rules may invest without a trader who handles that much. */
export const HOUSE_LEAST_MONEY = STARTING_CASH
export const MAX_RULE_COOLDOWN_TICKS = TICKS_PER_YEAR
export const AUTOMATION_LOG_LENGTH = 30
/** Days until an order of a rule is judged. Longer exaggerates more, see `docs/desk.md`. */
export const RULE_JUDGE_DAYS = lasts('short')
/** Settings of one rule that are remembered with their results. */
export const RULE_TRIES_KEPT = 5
/** With fewer orders nobody can tell a good rule from a lucky one. */
export const RULE_LEAST_ORDERS = 10
/** Smallest order a rule places, in dollars. */
export const MIN_RULE_ORDER = 10

// Office and equipment.
/** Share of everything paid for an item that selling it returns. */
export const EQUIPMENT_RESALE_SHARE = 0.5
/** Share of the price of an office that comes back when moving to a smaller one. */
export const OFFICE_REFUND_SHARE = 0.5

// Rescue loan, once per game.
/** Cash that the firm gets, on top of its overdue costs. */
export const RESCUE_LOAN = goalPrice('first', 'medium')
/** Added to what the firm owes, as a share of it. */
export const RESCUE_FEE = 0.2
/** Only a firm worth less than this gets it, gear and office included. */
export const RESCUE_LIMIT = goalPrice('first', 'short', 2)
/** The firm pays back only while it is worth more than this. */
export const RESCUE_REPAY_FROM = goalPrice('first', 'medium', 2)
/** Share of the worth above that limit that it pays per market day. */
export const RESCUE_REPAY_SHARE = 0.1

// Hedge fund. All rates are per year unless they say otherwise.
/** The firm must be worth this much before anyone trusts it with their money. */
export const FUND_MIN_FIRM_WORTH = goalPrice('giant', 'long', 2)
/** The first investors bring what the traders of the firm would handle for them, but at least this much. */
export const FUND_LEAST_MONEY = goalPrice('large', 'medium')
/** Licence and lawyers, as a share of that. So closing and starting again never pays. */
export const FUND_LICENCE_COST = 0.1
export const FUND_MANAGEMENT_FEE = 0.02
/** Share of the gains above the best value so far. */
export const FUND_PERFORMANCE_FEE = 0.2
export const FUND_QUARTER_DAYS = 63
/** After fees. Investors who get less look for something better. */
export const FUND_EXPECTED_RETURN = 0.03
/** How much beating the index fund counts, compared with the return itself. */
export const FUND_MARKET_WEIGHT = 0.5
/** Each report counts this much of the one after it. */
export const FUND_REPORT_MEMORY = 0.75
/** Investors stay calm at first, as if they had already seen this many normal reports. */
export const FUND_PATIENCE = 1.5
/** Most of the fund that can join or leave in one quarter. */
export const FUND_MAX_JOINING = 0.25
export const FUND_MAX_LEAVING = 0.4
export const FUND_REPORTS_KEPT = 12
/** A fund this small is not worth the paperwork, and closes. */
export const FUND_MIN_SIZE = 5_000
/** The yardstick that investors compare with. */
export const FUND_BENCHMARK_ID = 'adx'

// Goods and companies.
/** Goods never get further from their normal price than this many times, up or down. */
export const GOOD_PRICE_RANGE = 5
/**
 * Share of today's unusual prices of goods that investors expect to last. The rest
 * passes before it changes what a company is worth.
 */
export const GOOD_PRICE_PERSISTENCE = 0.15
/**
 * Goods with a market of their own. What each unit of shortage does, as logs: to what each
 * maker could sell, and to the price.
 */
export const SHORTAGE_ORDERS = 0.5
export const SHORTAGE_PRICE = 0.15
/** How fast buyers get used to what is on sale, per year. So no shortage lasts forever. */
export const BUYER_PATIENCE = 0.4
export const MAX_SHORTAGE = 0.7
/** How much of a shortage of a product reaches the makers of its parts. */
export const PARTS_PULL = 0.4
/** Sales per year of makers in the rest of the world, in dollars. */
export const OUTSIDE_SALES = 2_000_000_000
/** A product is at most this much better than its worst key input. 0 = both need the same level. */
export const QUALITY_STEP = 1
/** Only a safety net for broken saves. Research should get so hard that nobody comes near it. */
export const MAX_QUALITY = 1_000
/**
 * How much customers care about quality, and how many levels a product is already good
 * for without any. Together they say that level 2 sells 20% more than level 1, and
 * level 11 sells 6% more than level 10.
 */
export const QUALITY_STRENGTH = 0.8
export const QUALITY_BASE = 3
/** How much more a level sells that buyers wait for, as a log. The same less if nobody wants it. */
export const WANTED_STRENGTH = 0.3
/** What a wanted level adds to the price, as a share of the usual profit margin. */
export const QUALITY_PRICE = 0.1
/** Days that buyers and prices take to follow a change of what is on sale. */
export const QUALITY_DELAY_DAYS = lasts('short', 1.5)
/** Most of a good that companies buy. The rest goes to people, who all want something else. */
export const MAX_BUSINESS_DEMAND = 0.7

// Brands and reputations, from 1 to 100. All rates are per year.
/** What a company has that is as well liked as most, and one that nobody knows yet. */
export const USUAL_BRAND = 50
export const NEW_BRAND = 25
/** How much more a company at 100 sells than one at 0, as a log. Suppliers are chosen by facts. */
export const BRAND_STRENGTH = 0.3
export const REPUTATION_STRENGTH = 0.15
/** How much faster word gets around about a supplier at 100 than about a usual one. 0.6 = 60%. */
export const REPUTATION_WORD = 0.6
/** What a full brand adds to the price, as a share of the company's own profit margin. */
export const BRAND_PRICE = 0.5
/** How fast a level rises and falls to what the company deserves. Names are lost faster. */
export const BRAND_GAIN = 0.4
export const BRAND_LOSS = 0.8
/** Points for quality, per step of its appeal as a log, and the most it can bring or cost. */
export const BRAND_QUALITY = 60
export const BRAND_QUALITY_LIMIT = 30
/** Points lost by a company that nobody trusts, and by one that fills no order at all. */
export const BRAND_TRUST = 40
export const BRAND_DELIVERY = 60
/** Points for marketing. The more there is already, the less another dollar does. */
export const BRAND_MARKETING = 30
/** How much more extra marketing does for the best products. For poor ones it does nothing. */
export const MARKETING_TRUTH = 2
/** Usual marketing, as a share of the normal profit. It is part of the normal costs. */
export const MARKETING_SHARE = 0.1
/** What an owner can pick. 1 = usual. */
export const MARKETING_EFFORTS: readonly number[] = [0, 0.5, 1, 1.5, 2, 3]
/** Days between two decisions of a leader about marketing. */
export const MARKETING_PLAN_DAYS = lasts('short')

// Research. Its costs are counted in years of what is usual for the size of a company.
/** What companies usually spend on research, as a share of their normal profit. */
export const RESEARCH_SHARE = 0.2
/** Years for the step from level 1 to 2, and how fast that rises: level to this power. */
export const RESEARCH_YEARS = 0.6
export const RESEARCH_HARDER = 0.6
/** What others know already costs less to learn, down to this share. */
export const RESEARCH_CATCH_UP = 0.25
/** Research on a small product costs as much as if it made this share of the sales. */
export const RESEARCH_MIN_SHARE = 0.2
/** A company ten times as large pays this much more for each level, for its size. */
export const RESEARCH_SIZE_COST = 0.1
/** Days between two decisions of the officer, and between two of the owner about the effort. */
export const RESEARCH_INTERVAL_DAYS = lasts('moment', 1.5)
export const RESEARCH_PLAN_DAYS = lasts('short', 0.35)
/** What the player can pick. 1 = usual. */
export const RESEARCH_EFFORTS: readonly number[] = [0, 0.5, 1, 1.5, 2, 3]
/** How far ahead an officer counts what a new level brings. */
export const RESEARCH_HORIZON_YEARS = 5
/** Yearly wage of a newly hired worker at normal wages. It sets how many a company needs. */
export const WORKER_WAGE_ANNUAL = 50_000

// Growth of companies. All rates are per year.
/** How much more the best leader sells than an average one, as a log. The worst sells less. */
export const LEADER_STRENGTH = 0.8
/** The same for the boldest leader, who sells more than the team may be able to deliver. */
export const BOLD_STRENGTH = 0.65
/** How much more a fully trusted company sells than one that nobody trusts, as a log. */
export const TRUST_STRENGTH = 1.5
/**
 * How much more a company sells when the game's accounts hold all shares that can be
 * traded, as a log. A sought-after stock makes a name for the company.
 */
export const STOCK_FAME_STRENGTH = 0.4
/** Full strain in the long run leaves this much trust, as a log. */
export const STRAIN_TRUST_LOSS = 0.8
/** How fast customers change their minds, per year. */
export const TRUST_SPEED = 1
/** How fast customers that nobody serves any more find someone else, per year. */
export const LOST_CUSTOMERS_SPEED = 0.1
/**
 * Going public pays for new markets. So among stocks the small ones win more of those
 * customers than the giants: this much of the size next to a usual stock counts, as an
 * exponent, within the range.
 */
export const LOST_CUSTOMERS_SIZE = 0.5
export const LOST_CUSTOMERS_RANGE: readonly [number, number] = [0.2, 4]
/** Average rivals that every company has besides the ones in the game. */
export const OUTSIDE_RIVALS = 2
/** How fast a company closes the gap to what it could sell, without a limit. */
export const GROWTH_SPEED = 0.9
/** Nobody goes for more than this, however much customers want. */
export const MAX_GROWTH = 1.2
/** Below this revenue a company counts as small: it changes faster, and rivals notice it less. */
export const AGILE_BELOW = 400_000_000
/** How much more change a team can handle for each time its company is ten times smaller. */
export const SMALL_AGILITY = 0.8
/** Customers leave faster than new ones come. */
export const SHRINK_SPEED = 1
/** Shrinking causes strain too, but only this share of what growing does. */
export const SHRINK_EFFORT = 0.3
/** Strain from one year of growing 100% faster than the team can handle. */
export const STRAIN_GAIN = 5
export const STRAIN_RECOVERY = 0.6
/** What it costs to have no trust left, as a share of the normal profit and of revenue. */
export const TROUBLE_PROFIT_COST = 1.2
export const TROUBLE_REVENUE_COST = 0.07
/** Share of these costs that investors think will stay. They know that trust comes back. */
export const TROUBLE_STAYS = 0.4
/** Chance per year that a leader goes, plus what each year of losses or full strain adds. */
export const LEADER_CHANGE_RATE = 0.08
export const LEADER_FAILURE_RATE = 0.6
/** For a company without one. Not at once, or a new game would start with one big jolt. */
export const FIRST_LEADER_RATE = 1
export const LEADER_SKILL_MEAN = 50
export const LEADER_SKILL_SPREAD = 20

// The people who run listed companies. See `bosses.ts` and `bossStage.ts`.
/** Skill of somebody nobody has heard of. Companies pick the better ones, so those with a job are about average in the end. */
export const BOSS_SKILL_MEAN = 38
export const BOSS_SKILL_SPREAD = 18
/** How much of somebody's skill still counts when they become a CEO. The rest is a talent for leading that nobody knew of. */
export const LEAD_FROM_SKILL = 0.5
/** How much of winning customers is up to the head of sales. The rest is up to the CEO. */
export const SALES_PART = 0.4
/** Part of the usual profit that the best head of finance saves on top, next to the worst. */
export const BOSS_COSTS = 0.5
/** Smaller changes of it wait. */
export const BOSS_SAVES_STEP = 0.005
/** Days until a board or a CEO looks at people again, and until a new CEO begins with that. */
export const BOARD_REVIEW_TICKS = lastsTicks('medium')
export const BOSS_REVIEW_TICKS = lastsTicks('medium', 1.5)
export const BOSS_SETTLE_TICKS = lastsTicks('short', 0.5)
/** Days between two looks for somebody for an open job. */
export const BOSS_GAP_DAYS = lasts('short', 0.5)
/** Nobody is judged, and nobody leaves again, before they had this long. */
export const BOARD_TRIAL_TICKS = lastsTicks('medium', 0.4)
/** With this much trouble a board does not wait. From 0 to 1. */
export const BOARD_TROUBLE = 0.4
export const BOARD_TROUBLE_TICKS = lastsTicks('short')
/** How well a board judges people. */
export const BOARD_SKILL = 60
/** Points of skill that somebody else must be better by, and what full trouble takes off. */
export const BOARD_HURDLE = 32
export const BOARD_PATIENCE = 60
export const TEAM_HURDLE = 15
/** What a guess about somebody's skill is off by a share of, in points. */
export const HIRING_SCALE = 90
/** From this many times the size on, people have heard of a company, and what that seems to be worth in points. */
export const KNOWN_NAME = 3
export const FAME_TEMPTATION = 40
/** Pay grows with the size of the company to this power, and a CEO gets this many times as much. */
export const BOSS_PAY_SIZE = 0.35
export const CEO_PAY = 3
/** How much more the new job must pay, as a log. */
export const MOVE_HURDLE = 0.4
/**
 * How often somebody average gets a better offer from outside the stock market, and how much more
 * often good people do, as a power of their skill. So great people stay rare, and nobody has one for good.
 */
export const OUTSIDE_OFFERS_PER_YEAR = timesPerYear('long', 2)
export const OUTSIDE_OFFERS_SKILL = 3
/** How long people look for a job, and how many do at most. */
export const BOSS_FREE_TICKS = lastsTicks('medium')
export const BOSS_FREE_MOST = 60
export const BOSS_LOG_LENGTH = 6

// What analysts find out about these people. See `inquiries.ts`.
/** Days that an analyst needs for one company if they dig as much as usual. */
export const INQUIRY_DAYS = lasts('short', 1.5)
/** Days between two looks for something to do, while there is nothing. */
export const INQUIRY_IDLE_DAYS = lasts('moment')
/** How many companies they weigh against each other. */
export const INQUIRY_CHOICES = 12
/** Somebody who began so many days ago is hardly a surprise any more, because investors have seen the results. */
export const BOSS_NEW_DAYS = lasts('medium', 0.5)
/** What an unknown boss who has been there for ages is worth looking into, next to a new one, and a company that none of the traders follow, next to one that they do. */
export const INQUIRY_OLD_BOSS = 0.15
export const INQUIRY_UNFOLLOWED = 0.2
/** How much of what there is to know about the people is about the CEO. */
export const INQUIRY_CEO = 0.6
/** Points of skill that a mistake of 1 in `JUDGMENT_ERROR` means. */
export const BOSS_GUESS_SCALE = 60
/** Skill of a usual person who runs a listed company, and how far most are away from it. */
export const BOSS_USUAL_SKILL = 59
export const BOSS_USUAL_SPREAD = 14
/** How much more an analyst believes in a guess than it deserves, if they do not know themselves at all, and how much character adds. */
export const VERDICT_BOAST = 0.4
export const VERDICT_BOLD = 0.2
/** Verdicts that each analyst keeps up to date. */
export const VERDICTS_MOST = 24
/** Reports after the next one that somebody who knows the people sees coming. */
export const VERDICT_REPORTS = 3
/** How much more happens to the price than what these rules see. Measured, see `docs/companies.md`. */
export const VERDICT_TRUTH = 1.35
/** Verdicts are worked out again after so many days, and only so many on one day, which keeps the game fast. */
export const VERDICT_FRESH_DAYS = lasts('short', 0.3)
export const VERDICTS_PER_DAY = 2
/** How rarely traders think of a verdict, see `Clue`. The analyst tells them. */
export const VERDICT_HARDNESS = 0.3
/** From this move on, an analyst tells the traders to look at a stock, and they follow it so much more likely. */
export const VERDICT_WORTH_TELLING = 0.015
export const VERDICT_WATCH = 5
/** What is left of the hardness to see that a customer will leave once an analyst knows the company. */
export const VERDICT_TRADE_HARDNESS = 0.4

// Reports and investors.
export const REPORT_INTERVAL_DAYS = lasts('short')
/** Investors expect growth to go on for this many years. That is often too hopeful. */
export const GROWTH_HOPE_YEARS = 0.4
/** Growth beyond this looks like a one-time thing to them. */
export const GROWTH_HOPE_LIMIT = 0.5
/** A report that changes the expected value by this much is news. */
export const REPORT_NEWS_SIZE = 0.12

// Officers.
/** Days between two decisions of a department. */
export const HIRING_INTERVAL_DAYS = lasts('moment')
export const TRAINING_INTERVAL_DAYS = lasts('moment', 1.5)
/** Sizes of the changes that a hiring officer considers, as shares of all workers. */
export const HIRING_STEPS: readonly number[] = [0.01, 0.03, 0.1, 0.25]
/** How far ahead an officer counts what a change brings. */
export const HIRING_HORIZON_DAYS = lasts('short', 2)
export const TRAINING_HORIZON_DAYS = lasts('medium', 0.8)
/** One-time costs per person, as shares of their yearly wage. */
export const HIRE_COST = 0.03
export const SEVERANCE_COST = 0.06
/** How impressive an advanced course looks. 1 = worth its price, whatever it brings. */
export const COURSE_APPEAL = 1.5

// Factories.
/** Orders that a new company starts with, as a share of what one line makes. */
export const STARTING_ORDERS = 0.5
/** Orders that come with every new line, as a share of what it makes. The rest is won over time. */
export const NEW_LINE_ORDERS = 0.7
/**
 * Customers close by, as the number of lines they keep busy. A new line reaches them at
 * once. With this many orders, the next line only brings half of what it could make.
 */
export const NEARBY_LINES = 4
/**
 * Lines that a region has room for at the usual price, by what they cost, in founding loans. With
 * twice as many, the next one costs twice as much.
 */
export const REGION_ROOM_LOANS = 3
/** How fast people at a plant get less done with more lines than its leader runs well. 1 = twice the lines, half the work. */
export const OVERLOAD_WORK = 1
/** What they get done at least, however many lines there are. Most of the profit is gone by then. */
export const OVERLOAD_LEAST = 0.3
/** What a plant runs well when nobody has time to guide it, as a part of what its manager could. */
export const LEAST_GUIDANCE = 0.2
/** A plant with this many lines takes all the time that a guide has for one. A smaller one takes less. */
export const GUIDED_LINES = 12
/** Growth per year from customers who hear of a company that delivers, in an empty market. */
export const WORD_OF_MOUTH = timesPerYear('long', 2)
/** What a factory knows about one product is a head start for the next. 1 = it knows all of it. */
export const BRANCH_HEAD_START = 0.7
/** Changing the lines of a site to another product, as a share of the price of new ones. */
export const RETOOL_COST = 0.35
/** Sites are built in sections of this size, in square meters. Each one opens on its own. */
export const SECTION_AREA = 1_000
/** What cranes and crews cost for each order, in sections. It makes a large order cheaper for its size. */
export const SECTION_SETUP = 0.5
/** Share of the upkeep of a full site that is paid for the land, however little stands on it. */
export const LAND_UPKEEP = 0.25
/** What a company pays for building materials that it or a subsidiary makes, in market prices. */
export const OWN_MATERIALS_PRICE = 0.75
/** How much longer building takes when there are twice as many buyers as materials. 1 = twice. */
export const SCARCITY_DELAY = 1
/** Below this share of filled orders nobody recommends a company. At 1 everybody does. */
export const MIN_DELIVERY = 0.95
/** A manager on site handles this many times the growth that a leader far away does. */
export const ON_SITE_HANDLING = 1.5
export const LOAN_INTEREST_ANNUAL = 0.01
/** Paces that a manager can run the lines at. */
export const LINE_PACES: readonly number[] = [0.25, 0.5, 0.75, 1, 1.25, 1.5]
/** What one truck costs per year at the normal price of transport. */
export const TRUCK_COST_ANNUAL = 100_000
/** Price of a truck without a contract. 1 = the normal price of transport. */
export const SPOT_FREIGHT_PRICE = 1.15
export const LOGISTICS_INTERVAL_DAYS = lasts('moment')
/** Sizes of the contracts that an officer considers, as shares of all trucks needed. */
export const FREIGHT_BOOKING_STEPS: readonly number[] = [0.1, 0.25, 0.5, 1]
/** How long an unusual price of transport usually lasts. */
export const FREIGHT_PRICE_MEMORY_DAYS = lasts('short', 1.5)
/** How easy a contract is to misjudge, as a share of what it costs. */
export const FREIGHT_RISK = 0.4
/** What an own truck costs once. */
export const TRUCK_PRICE = 100_000
/** How long an own truck lasts on average. Needed ones are replaced, as a cost of each year. */
export const TRUCK_LIFE_YEARS = 5
/** How far ahead an officer looks before buying one. */
export const FLEET_HORIZON_YEARS = 10
/** Costs per year of a truck that drives, as a share of `TRUCK_COST_ANNUAL`. They follow the price of transport. */
export const TRUCK_FUEL = 0.2
/** The driver is paid whether the truck is needed or not. Same unit. */
export const TRUCK_DRIVER = 0.3
/** Yard and mechanics per year, however few trucks there are. This is what makes them too dear for a small company. */
export const TRUCK_YARD_ANNUAL = 120_000
/** Shares of the need that the owner can allow own trucks for. */
export const FLEET_LIMITS: readonly number[] = [0, 0.25, 0.5, 0.75, 1]
/** Sizes of the orders that an officer considers, as shares of the trucks still allowed. */
export const FLEET_ORDER_STEPS: readonly number[] = [0.25, 0.5, 1]
/** How impressive trucks with the own name look, as a share of their price. */
export const FLEET_APPEAL = 0.6
/** Most of the company's cash that an officer spends at once on something it could do without. */
export const OFFICER_CASH_SHARE = 0.5
/** Own trucks that it takes to found a logistics firm with them. */
export const LOGISTICS_FIRM_TRUCKS = 25
export const LOGISTICS_FIRM_FEE = 2_000_000
/** Net margin of an own logistics firm before the wages of its managers. */
export const LOGISTICS_FIRM_MARGIN = 0.07
/** What customers want from it once it ships for others too, compared with what its trucks can do. */
export const LOGISTICS_FIRM_DEMAND = 1.2
/** Mood of the workers when nothing is special. They then get a normal amount done. */
export const NORMAL_MOOD = 0.5
/** What people get done more in the best mood than in the worst. */
export const WORK_FROM_MOOD = 0.2
/** How far each cause can move the mood. */
export const MOOD_FROM_CLEANLINESS = 0.35
/** Cleaner than this lifts the mood, dirtier spoils it. */
export const MOOD_CLEAN_ENOUGH = 0.6
export const MOOD_FROM_LEADER = 0.12
export const MOOD_FROM_OVERTIME = 0.5
export const MOOD_FROM_SHORTAGE = 0.4
/** Days until mood and cleanliness have moved most of the way to where they are going. */
export const MOOD_DAYS = lasts('short', 0.7)
export const CLEANLINESS_DAYS = lasts('moment', 2.5)
/** Share of the workers who quit per year in the best mood, and what the worst adds. */
export const QUIT_RATE_MIN = 0.02
export const QUIT_RATE_UNHAPPY = 0.5
/** Square meters of lines at normal pace that one cleaner keeps spotless. */
export const CLEANER_AREA = 1_000
export const CLEANER_WAGE_ANNUAL = 30_000
/** How much more upkeep a line needs in a place that nobody cleans. */
export const DIRT_WEAR = 0.5
export const CLEANING_INTERVAL_DAYS = lasts('moment', 1.5)
/** Changes that an officer considers, as shares of the cleaners needed. */
export const CLEANING_STEPS: readonly number[] = [0.1, 0.3, 1]
/** Upkeep of a line rises with its pace to this power, because it wears out faster. */
export const PACE_WEAR = 3
export const PRODUCTION_INTERVAL_DAYS = lasts('moment')
/** Big orders. Offers that a manager compares at once, and what these can be like. */
export const BIG_ORDER_OFFERS = 3
/** Time to make one. */
export const BIG_ORDER_DAYS: readonly number[] = [lasts('short'), lasts('short', 2), lasts('short', 3)]
/** Size, as a share of what the plant usually sells in that time. */
export const BIG_ORDER_SIZES: readonly number[] = [0.1, 0.25, 0.5, 0.8]
/** Whoever buys a lot wants it cheaper. This is how much of the usual margin is left, at least and at most. */
export const BIG_ORDER_MARGIN: readonly [number, number] = [0.35, 0.75]
/** What the customer gets back for goods that are not ready in time, as a share of their price. */
export const BIG_ORDER_LATE_COST = 0.25
/** How good a large order looks, whether the plant can make it or not, as a share of its price. */
export const BIG_ORDER_APPEAL = 0.1
/** Finished ones that the player can still look at. */
export const BIG_ORDER_LOG = 8
/** How often a floor manager thinks about an extra shift while there is a big order. */
export const SHIFT_REVIEW_DAYS = lasts('moment')
/** How much of a full extra shift managers count on when they agree on an order. The floor manager decides. */
export const SHIFT_RELIANCE = 0.6
/** Extra wages, as a share of the price of what the shift makes. */
export const SHIFT_COST = 0.03
/** What an extra shift does to the mood if all lines work it. */
export const MOOD_FROM_SHIFT = 0.15
/** How much more dirt lines with an extra shift make. */
export const SHIFT_DIRT = 0.25
/** Skill of a manager in a job on the side, as a share of their own. A person for it does better. */
export const SIDE_JOB_SKILL = 0.9
/** Skill of people from the main plant in a plant without a manager, as a share of their own. */
export const AWAY_SKILL = 0.8
/** The same again for each further plant they look after, because they have less time for each. */
export const AWAY_STRETCH = 0.9
/** The same again if the plant is in another region. */
export const FAR_AWAY_SKILL = 0.8
/** Skill of the leader of a region in a plant there without a manager, as a share of their own. */
export const LEADER_REACH = 0.85
/** The same again for each further plant there that they look after. */
export const LEADER_STRETCH = 0.85
/** How often the leader of a region looks for people to hire. */
export const LEADER_REVIEW_DAYS = lasts('short', 0.5)
/** Lines that a leader thinks about buying at once, and the years in which they should pay off. */
export const LEADER_LINE_STEPS: readonly number[] = [1, 2, 5, 10, 20]
/** The same for sections of a site. */
export const LEADER_SECTION_STEPS: readonly number[] = [2, 5, 10]
export const LEADER_LINE_YEARS = 10
/** Most of the company's cash that a leader may spend on lines or buildings at once. The player picks one. */
export const LEADER_SPENDING: readonly number[] = [0, 0.1, 0.25, 0.5]
export const USUAL_LEADER_SPENDING = 0.25
/** How far the skill of a person can be off from their grade, and what one point does to the wage. */
export const GRADE_SKILL_SPREAD = 5
export const GRADE_WAGE_PER_SKILL = 0.04
/** How many people like each model in `STAFF_CANDIDATES` look for a job in the office in one game. */
export const APPLICANTS_PER_GRADE = 1
/** Until somebody else of the same kind looks for a job instead. */
export const APPLICANT_STAY_TICKS = lastsTicks('long', 0.5)
/** How far they can be off from their model: each skill, and how far they can grow. */
export const APPLICANT_SKILL_SPREAD = 10
export const APPLICANT_LIMIT_SPREAD = 12
/** What one point of skill above the model adds to price and wage. 0.03 = 3%. */
export const APPLICANT_PRICE_PER_SKILL = 0.03
/** Everyone has at least this much to learn. */
export const LEAST_GROWTH = 8
/** Nobody who is there on the first day of either world can grow further than this. The top is for people that the player finds. */
export const FIRST_PEOPLE_LIMIT = 72
/** One of the first interns can always grow at least this far. */
export const DECENT_LIMIT = 66
/** How far the skill of people in a factory can still grow. Like for recruits, the levels can bring that much. */
export const KEY_GROWTH = { min: 6, max: 38 } as const
/** How long someone who is only passing through looks for a job in a factory. */
export const VISITOR_STAY_DAYS = lasts('medium')
/** Talents among the workers. How many can wait for a job at once. The oldest one makes room. */
export const TALENT_ROOM = 4
/** With this many workers a talent is found half as often as among very many. */
export const TALENT_CROWD = 100
/** People who stand out at the same time. The training officer picks one. */
export const TALENT_PICKS = 3
export const TALENT_SKILL_MEAN = 35
export const TALENT_SKILL_SPREAD = 14
/** What they ask for, as a share of the usual wage for their skill. */
export const TALENT_WAGE = 0.6
/** Heads of subsidiaries who help another company of the group: how long they stay. */
export const VISIT_DAYS = lasts('short')
/** What the best head of production takes off the costs, as a share. */
export const VISIT_COSTS = 0.025
/** How much more growth a company can take with the best head of staff. 0.4 = 40%. */
export const VISIT_GROWTH = 0.4
/** How much faster research is with the best head of research. */
export const VISIT_RESEARCH = 0.4
/** Visits that are over and still shown, per company. */
export const VISITS_KEPT = 4
/** Lines in the list of visits. */
export const VISITS_SHOWN = 8
/** Days of working together until nothing about someone is hidden any more. */
export const INSIGHT_FULL_DAYS = 900
/** How long somebody is on trial. */
export const TRIAL_DAYS = lasts('medium')
/** How long they wait for an answer afterwards. Without one they go home. */
export const TRIAL_WAIT_DAYS = lasts('medium', 3)
/** Part of the price that is paid at the start of a trial. Whoever stays costs only the rest. */
export const TRIAL_FEE = 0.05
/** People in the team before there is a chair for a trial. */
export const TRIAL_FROM_TEAM = 3
/** Days of getting to know somebody per day on trial, so that nothing is hidden at the end. */
export const TRIAL_INSIGHT = 1.5
/** The same for how far they can grow, which stays a guess for hours. */
export const TRIAL_WATCH = 6
/** How much more a talk with somebody on trial matters to whoever knows people. */
export const TRIAL_TALK_WEIGHT = 3
/** A firm only invites by itself if the trial costs at most this share of its cash. */
export const TRIAL_INVITE_CASH = 0.02
/** How well people for a trial are picked without an HR manager, as a skill. */
export const TRIAL_INVITE_SKILL = 10
/** Colleagues to compare somebody on trial with. */
export const TRIAL_RIVALS_SHOWN = 5
/** The first day on which a hidden perk can show. */
export const HIDDEN_TRAIT_MIN_DAYS = 60
/** How often someone who knows people talks to one of them. */
export const INTERVIEW_INTERVAL_DAYS = 10
/** One talk is worth this many days of working together, plus more for skill. */
export const INTERVIEW_DAYS = 60
export const INTERVIEW_SKILL_DAYS = 240
/** People who ask for a job at the same time. An HR manager invites one of them. */
export const INVITE_PICKS = 6
/** How many more people they meet with each part of their time. */
export const INVITE_PER_PART = 2.5
/** How much sooner the next person comes with each part of it. */
export const SEARCH_SPEED = 0.1
/** How many more people look for a job here if somebody has the right numbers. */
export const RECRUIT_POOL_EXTRA = 1
/** How long until an HR manager thinks again about their time. */
export const HR_REVIEW_DAYS = lasts('short', 0.6)
/** How much faster somebody learns with all the time of a perfect HR manager. */
export const CARE_XP = 0.9
/** What all their time for new people seems worth, next to somebody who can still learn everything, and how fast it fades. */
export const SEARCH_WORTH = 0.45
export const SEARCH_FADE = 0.75
/** How strongly a taste for new people, or against them, counts. Even who loves it stops at some share of their time. */
export const SEARCH_PULL = 3
export const SEARCH_PULL_END = 0.75
/** How much more somebody who can still learn everything gets out of an old school report. */
export const SCHOOL_REPORT = 1.5
/** What the armchair does in one talk, in points of burnout. */
export const ARMCHAIR_REST = 12
/** How far off an HR manager can be about someone, in skill points. */
export const INVITE_SCALE = 30
/** What a good perk counts next to skill points. */
export const INVITE_TRAIT_VALUE = 10
/** How far off zero an opinion must be before it is more than "nothing special". */
export const CLEAR_OPINION = 0.4
/** Experience of the people who run a factory, once it has a line. They need as much as staff. */
export const KEY_XP_PER_DAY = 2
export const KEY_SKILL_GAIN_PER_LEVEL = 2
/** Price for each point of a branch that is reset, in yearly wages. */
export const KEY_RESET_COST_YEARS = 1
/** Paid once to hire a manager or another key person, as a share of the yearly wage. */
export const MANAGER_HIRE_COST = 0.1
export const MAX_COMPANY_NAME_LENGTH = 24
/** How much the player's new company knows, from 0 to 1. See `getEntryLevel`. */
export const FOUNDER_TALENT = 0.5

// New companies.
/** Founded per year in an empty world. It falls to 0 at `COMPANY_ROOM`. */
export const FOUNDING_RATE = 86
export const COMPANY_ROOM = 600
/** Yearly sales of a new company, drawn evenly between the two. */
export const FOUNDING_REVENUE: readonly [number, number] = [2_000_000, 6_000_000]
/** Fixed costs, as shares of the profit that the first sales would bring. Above 1 = a loss. */
export const FOUNDING_FIXED_COSTS: readonly [number, number] = [0.7, 2]
/** What the best idea could sell per year. */
export const LARGEST_IDEA = 4_000_000_000
/** Higher = large ideas are rarer. */
export const RARE_IDEAS = 2
/** Where many stocks are gone, more ideas are large, because nobody serves those customers. */
export const IDEAS_IN_GAP = 1
/** For this long, a company that closed can play a part in the story of a new one. */
export const CLOSED_REMEMBERED_TICKS = lastsTicks('long')
/** Companies of this size sometimes split a part off: this share of their sales, up to the limit. */
export const GIANT_REVENUE = 5_000_000_000
export const SPIN_OFF_SHARE = 0.02
export const SPIN_OFF_SALES = 150_000_000
/** Average makers of a good that founders always expect, so an empty market is not everything. */
export const FOUNDING_CROWD = 3
/** Small companies at the start of a game. The oldest are this many times as large as a new one. */
export const STARTING_COMPANIES = 150
export const STARTING_COMPANY_SPREAD = 60
/** How much more founders like an industry when all of its stocks are gone. */
export const FOUNDING_GAP_PULL = 30
/** A company needs this revenue and trust to go public. */
export const LISTING_MIN_REVENUE = 250_000_000
export const LISTING_MIN_TRUST = 0.85
/** Investors take a smaller one the more stocks its industry has lost. Higher = much smaller. */
export const LISTING_GAP_PATIENCE = 3
/** An industry may have this much more stocks than usual while others lack good companies. */
export const LISTING_SPARE = 0.25
/** How often a stock that is gone gets replaced per year. */
export const LISTING_RATE = timesPerYear('medium', 0.5)

// Taking the player's company public.
/** Parts of the company that the player can sell. Above half, it would no longer be theirs. */
export const FLOAT_OPTIONS: readonly number[] = [0.1, 0.25, 0.45]
/** What the banks keep of the money from investors. */
export const LISTING_FEE = 0.07
/**
 * Investors want a yearly profit of this many founding loans first. A fixed sum would let a
 * maker of cars go public in the first year and ride on all the growth still to come.
 */
export const LISTING_PROFIT_OF_LOAN = 0.6

// Subsidiaries.
/** Paid on top of what the owners ask, because the buyer gets to decide everything. */
export const TAKEOVER_PREMIUM = 1.25
/** Companies that the player can pick from, for suppliers and for rivals. */
export const TAKEOVER_CHOICES = 6
/** How often a CEO thinks about the team, and how many people they meet for each job. */
export const TEAM_REVIEW_DAYS = lasts('short', 1.5)
export const TEAM_APPLICANTS = 5
export const APPLICANT_SKILL = { mean: 45, spread: 18 } as const
/** The wage of a manager in a subsidiary. It rises by this power of e per point of skill. */
export const MANAGEMENT_WAGE = { base: 10_000, growth: 0.034 } as const
/** A CEO earns this many times as much as a manager of the same skill. */
export const CEO_WAGE = 2
/** What an owner can give a subsidiary on top, as a share of its sales per year. */
export const EXTRA_MONEY_SHARES: readonly number[] = [0, 0.005, 0.01, 0.02, 0.04]
/** Days between two times that a CEO spends it. */
export const EXTRA_MONEY_DAYS = lasts('short', 0.7)
/** The most that trained workers save, as a share of all costs. */
export const KNOW_HOW_SAVING = 0.08
/** Half of that takes this much well spent money, as a share of the costs of a year. */
export const KNOW_HOW_COST = 0.08
/** Share of the know-how that is lost each year, when people leave. */
export const KNOW_HOW_LOSS = 0.25
/** How good something seems that only shows off, as a share of its price. */
export const SHOW_OFF_APPEAL = 2.5
/** Years that count when a CEO asks what growth is worth. */
export const TEAM_GROWTH_YEARS = 3

// Raw materials.
export const CONTRACT_DAYS = lasts('medium')
/**
 * Contracts get signed by themselves when they cost at most this many percent of the normal price.
 * An unusual price passes, so the time to sign is while a material is cheap. Comparing with the
 * price of today does the opposite, and lost money in every test. Lower waits for bargains, and
 * higher buys safety.
 */
export const USUAL_CONTRACT_LIMIT = 96
export const CONTRACT_LIMITS = { min: 50, max: 200 } as const
/** Suppliers that offer a contract for each material. */
export const CONTRACT_OFFERS = 3
/** What suppliers want on top of the expected price. The larger they are, by sales, the more. */
export const CONTRACT_MARGIN = { small: 5_000_000, large: 5_000_000_000, min: 0.01, max: 0.05 } as const
/** Share of an unusual price that suppliers expect to last for the length of a contract. */
export const CONTRACT_PRICE_WEIGHT = 0.4
/** A supplier never promises more than this share of what it makes to one customer. */
export const CONTRACT_SUPPLIER_SHARE = 0.5
/** How much dearer each further mine of a kind is, as a share of the first. */
export const MINE_COST_RISE = 0.5

// Joining and leaving the stock market.
/** Names of former newcomers that old logs can still show. The oldest are forgotten. */
export const FORMER_STOCKS_KEPT = 150
/** First price of one share. The number of shares follows from the company's size. */
export const IPO_SHARE_PRICE = 20
/** Young stocks swing more than most. */
export const IPO_VOLATILITY = 0.5
export const IPO_BETA = 1.2
/** Market days with a loss after which a company closes. Its reserves are gone by then. */
export const BANKRUPTCY_LOSS_DAYS = lasts('medium')
/**
 * What a company that earns little or loses money is still worth, as a share of a usual one
 * with the same sales, while its reserves are full. A buyer could turn it around.
 */
export const TURNAROUND_VALUE = 0.25
/** Below this share of its reserves, a report says that a company runs out of money. */
export const LAST_RESERVES = 0.4

// Mergers between listed companies.

/** Deals that people talk about per market year in the whole world. Not all of them come true. */
export const MERGER_RATE = timesPerYear('medium', 1.05)
/** From the news of a deal until it is done. */
export const MERGER_TICKS = lastsTicks('short', 2)
/** A buyer is worth at least this many times as much. */
export const MERGER_MIN_BUYER = 3
/** Below this part of its own worth, a buyer pays with cash, and otherwise with shares. */
export const MERGER_CASH_SHARE = 0.1
/** No merger may give a company more than this part of the sales of its industry. */
export const MERGER_LARGEST_SHARE = 0.3
/** Once losses have eaten so much of its reserves that less than this is left, a company gets offers. */
export const MERGER_TROUBLE = 0.85
/** Part of the fixed costs of the smaller company that is saved. */
export const MERGER_SAVINGS = 0.3
/** Trouble of putting two companies together, if both were the same size. */
export const MERGER_STRAIN = 0.5
/** How fast the price goes to the offer, per year, and what is left of its usual swings. */
export const MERGER_PULL = 250
export const MERGER_SWINGS = 0.3

// Contracts between companies.
/** From signing to the end. Each contract draws its length from this range. */
export const TRADE_TICKS: readonly [number, number] = [lastsTicks('medium', 0.7), lastsTicks('medium', 2)]
/** Other inputs than transport that a company signs contracts for, the most important ones first. */
export const TRADE_INPUTS = 2
/** Part of what a company needs of a good that comes from a contract. The rest it buys day by day. */
export const TRADE_COVER = 0.6
/** The most that one customer, and all of them together, may take of what a supplier makes. */
export const TRADE_LARGEST_CUSTOMER = 0.2
export const TRADE_ALL_CUSTOMERS = 0.6
/** Below this part of its need, a contract is not worth the paper. */
export const TRADE_SMALLEST = 0.1
/** What a customer sees in a contract, as a share of its volume: no search, and a known price. */
export const TRADE_SAFETY = 0.08
/** Changing the supplier costs this much of the volume. */
export const TRADE_CHANGE_COST = 0.02
/** How much cheaper a supplier offers that cannot deliver at all. Smaller troubles, smaller discounts. */
export const TRADE_TROUBLE_DISCOUNT = 0.15
/** What it costs a customer to replace late goods, and a supplier to be late, as a share of them. */
export const TRADE_RUSH_COST = 0.35
export const TRADE_LATE_COST = 0.12
/** Usual delays are part of the normal costs, as with research. Whoever has better partners saves money. */
export const TRADE_USUAL_LATE = 0.045
/** Stocks and spare parts hide trouble for about this long before customers feel it. */
export const TRADE_BUFFER_DAYS = lasts('short', 0.5)
/** Everyone is a little late now and then. Nobody counts less than this. */
export const TRADE_SLACK = 0.15
/** Days of missing deliveries until a customer leaves, and how many a good day makes up for. */
export const TRADE_PATIENCE_DAYS = lasts('short', 0.33)
export const TRADE_FORGIVEN = 0.03
/** While a customer without a supplier looks for another one, it finds this much elsewhere. */
export const TRADE_SEARCH_TICKS = lastsTicks('short')
export const TRADE_MAKESHIFT = 0.85
/** Sales that a supplier loses with a customer. It finds somebody else for the rest. */
export const TRADE_LOST_SALES = 0.6
/** How much late supplies hold back a company: all of its transport, a key input, or another one. */
export const TRADE_DEPENDENCE = { transport: 0.3, key: 0.3, other: 0.15 } as const
/** Deliveries that fail with full strain, without any reserves, and with the worst boss. */
export const TRADE_STRAIN_LOSS = 0.5
export const TRADE_MONEY_LOSS = 0.4
export const TRADE_LEADER_LOSS = 0.12
/** A contract is news if it stands for this much of the sales of the supplier. */
export const TRADE_NEWS_SHARE = 0.05

// Hidden gems and stakes in companies without a stock.
/** Such a stake is hard to sell, so people pay less for the same profit than on the market. */
export const PRIVATE_DISCOUNT = 0.8
/** Owners of a young company ask at least for this share of the profit it could make. */
export const ASKED_PROFIT_FLOOR = 0.5
/** What the owners ask on top of today's worth. */
export const OWNER_MARKUP = 1.1
/** What it costs to sell a stake again, as a share of its worth. */
export const STAKE_SALE_COST = 0.05
/** Owners never sell more of the company than this. */
export const MAX_STAKE_SHARE = 0.1
/** No more than this part of the firm's worth goes into one unknown company. */
export const MAX_STAKE_OF_WORTH = 0.1
export const MIN_STAKE = 250
export const STAKE_HISTORY_DAYS = 21
export const STAKE_HISTORY_LENGTH = 60
/** How long an analyst looks around before they pick the best they saw. */
export const SCOUT_INTERVAL_DAYS = 189
/** Companies that one analyst gets to look at in that time. */
export const SCOUT_SAMPLE = 15
/** How long the owners wait for an answer. */
export const FIND_OPEN_DAYS = lasts('medium')
/** So many traders at most hear of a find while the owners wait, one after the other. */
export const GEM_LISTENERS = 6
export const GEM_TALK_DAYS = Math.floor(FIND_OPEN_DAYS / (GEM_LISTENERS + 1))
/** How often a trader asks themselves whether to keep a stake, and how far ahead they look then. */
export const GEM_REVIEW_DAYS = lasts('medium', 0.5)
export const GEM_KEEP_YEARS = 1
/** Stakes are hard to sell. So no more than this part of a trader's budget is stuck in them, and of the firm's worth. */
export const GEM_TRADER_SHARE = 0.2
export const GEM_FIRM_SHARE = 0.2
/** Whoever is hardly convinced still takes this part of what they could. */
export const GEM_SMALLEST_PART = 0.25
/** How far ahead an analyst thinks. */
export const SCOUT_HORIZON_YEARS = 3
/** A find must promise this much in that time, or the analyst says nothing. 0.2 = 20%. */
export const SCOUT_HURDLE = 0.2
/** How good fast growing sales look. 1 = sales that grow by 50% look like 50% more to win. */
export const SCOUT_HYPE_SCALE = 3

// Decisions. How they are made is in `decision.ts`, and how people think in `thinking.ts`.
/** Studying something is like looking at each clue this many times. */
export const STUDY_LOOKS = 2
/** What is left of a usual mistake after studying it. */
export const STUDY_ERROR = 0.7
/** How sure someone feels who has no idea how little they know. */
export const TOO_SURE = 0.95
/** A price that moved this much away from its usual level is all that somebody with a taste for trends could want. */
export const TREND_FULL = 0.12
/** How much likelier somebody follows a company that they like in full. */
export const TASTE_WATCH = 6
/** Dividends per year that are all somebody who likes them can wish for. */
export const INCOME_FULL = 0.04
/** A gain that is large enough for somebody who likes to let gains run, or to take them early, to feel it in full. */
export const RUN_GAIN = 0.1
/** Whoever adds to a winning trade waits for this gain, and has at most so many times the usual sum in it. */
export const ADD_MIN_GAIN = 0.03
export const ADD_MOST = 2
/** Orders up to this part of the money that they handle cost nothing extra, and those above the other as much as usual. */
export const SMALL_ORDER = { free: 0.1, usual: 0.4 } as const

// Moments that perks can wait for (`situations.ts`).
/** Without a trade for so long. */
export const WAITED_DAYS = lasts('short', 2.5)
export const WINNING_STREAK = 3
export const LOSING_STREAK = 2
export const FRESH_BURNOUT = 0.2
export const TIRED_BURNOUT = 0.5
/** Up to so many people are a tiny firm. A full office starts at `CLOSE_TEAM_SIZE`. */
export const QUIET_TEAM_SIZE = 3
/** A gain up to this is a small one. */
export const SMALL_WIN = 0.04
/** What a full leaning adds to an option that goes fully its way, as a share of what is at stake. */
export const LEANING_STRENGTH = 0.4
/** Trust in the player from 0 to 1. It is also how much of a wish counts. */
export const START_TRUST = 0.5
/** What a free hand adds, and a wish that is just what someone wants. The opposite costs the same. */
export const FREE_HAND_TRUST = 0.25
export const TRUST_FIT = 0.4
/** Share of the way to the trust that the player deserves, per year. */
export const TRUST_IN_PLAYER_SPEED = 1.5
/** Lost at once with each new wish. */
export const WISH_CHANGE_TRUST = 0.06

// What traders and analysts work on
/** Days until someone thinks about their focus again, give or take a quarter. */
export const FOCUS_DAYS = lasts('medium', 0.5)
/** How much people mind a risk: what they would give up for less variance per year. */
export const FOCUS_RISK = 0.33
/**
 * What someone at top skill finds until then if they follow as much as a person can, as a
 * share of their budget. Measured with the `focus` scenario, by who stays on one thing.
 */
export const FOCUS_FRESH_CHANCES = 0.08
/** How much of what looks good today is still there once someone has moved to it. */
export const FOCUS_TODAY = 0.25
/** How far off people judge a field, as a share of their budget. */
export const FOCUS_JUDGMENT_SCALE = 0.025
/** What it is worth that an analyst can also find hidden gems, as a share of the traders' budgets. */
export const FOCUS_SCOUTING = 0.05
/** How much a wish of the player weighs next to other leanings. */
export const FOCUS_WISH = 3
/** Days until someone who did something else thinks about the wish again. */
export const FOCUS_WISH_DAYS = lasts('short')
/** How often a budget is invested anew until then. Each time, contacts in a field can help. */
export const FOCUS_TURNOVER = 1.5
/** How well one stock answers a wish for its whole industry. */
export const FOCUS_INSIDE_WISH = 0.5
/** How far people think ahead when they ask themselves how well they would know a field. */
export const FOCUS_FORESIGHT_DAYS = DAYS_PER_YEAR

// How well people know an industry
/** Days in a field until someone knows half of all there is to know. */
export const KNOWLEDGE_DAYS = 5 * DAYS_PER_YEAR
/** How much of a day counts for the field, by what someone works on. */
export const KNOWLEDGE_TEACHES: Readonly<Record<AssignmentScope, number>> = { macro: 0, sector: 1, ticker: 0.5 }
/** How much of what someone knows about a field they can use there. */
export const KNOWLEDGE_USE: Readonly<Record<AssignmentScope, number>> = { macro: 0.3, sector: 1, ticker: 1 }
/** What knowing everything about a field adds there, where 1 is top skill. */
export const KNOWLEDGE_SKILL = 0.2
/**
 * How often someone who knows everything about a field buys from a person they know there,
 * and how far below the price at top skill. 0.045 = 4.5%.
 */
export const KNOWLEDGE_CONTACT_CHANCE = 0.4
export const KNOWLEDGE_CONTACT_DISCOUNT = 0.045

// Traders who settle in the industry they know best
/** How much the industry they know best pulls at their choice of a focus. Compare `FOCUS_WISH`. */
export const FOCUS_CALLING = 11
/** What is left of it once the player asked for something, or while they follow a dream. So a wish still counts. */
export const CALLING_ASIDE = 0.25
/** From liking variety to going deep. More people go deep than not. */
export const EXPERT_NATURE = { least: -0.6, most: 1 } as const
/** How much at home somebody feels in the industry that always interested them, before they know it. */
export const EXPERT_FIRST_FEELING = 0.5
/** How far from a home the whole market is. It drives some away, and others like it for that. */
export const EXPERT_WIDE = 0.3
/** How many times further ahead somebody thinks who goes as deep as anyone can. */
export const EXPERT_PATIENCE = 9
/** How much more money somebody who knows everything about an industry handles well there in the best times. In the worst it is as much less. */
export const EXPERT_BOOK_CLIMATE = 0.45
/** How far the companies of an industry have to run ahead of the others until its times could not be better. 0.06 = 6%. */
export const CLIMATE_FULL = 0.06
/** How much more often contacts call in the best times, and how much less in the worst. */
export const CLIMATE_CONTACTS = 1
/** From here on they are called an expert. The same as the rank in `KNOWLEDGE_RANKS`. */
export const EXPERT_FROM = 0.7

// Bonuses. How they stack is in `stacking.ts`.
/** Bonuses never raise a chance or a share of people above this. */
export const MAX_CHANCE = 0.9

// Clients of the trading firm.
/** How many offers wait at the same time, and how long until the next one comes. */
export const CLIENT_OFFERS = 3
export const CLIENT_ARRIVAL_DAYS = lasts('medium', 0.3)
/** How long one waits for an answer. */
export const CLIENT_STAY_DAYS = lasts('medium', 3)
/** A disappointed client talks, so the next one takes this much longer. */
export const CLIENT_DISAPPOINTED_DAYS = lasts('medium', 0.5)
/** Each point of reputation brings clients with this much more money, up to so many times as much. 0.02 = 2%. */
export const CLIENT_MONEY_PER_REPUTATION = 0.02
export const CLIENT_REPUTATION_MOST = 2
/** What clients think a firm can handle that has nobody to show yet, in dollars. */
export const CLIENT_MIN_TRUST = 5_000
/** How far the money of one client is above or below what is usual for the kind. */
export const CLIENT_MONEY_SPREAD = 0.3
export const CLIENT_RESULTS_KEPT = 12
/** How long until a client manager looks again at who waits, and at their time. */
export const CLIENT_REVIEW_DAYS = lasts('short', 0.5)
/** How much sooner clients come with each part of a perfect client manager's time. */
export const CLIENT_MEET_SPEED = 0.3
/** How much more they get out of a client by bargaining. */
export const CLIENT_DEAL = 0.3
/** By how much a client asks for less with all their time, and how long trust takes to grow. */
export const CLIENT_PATIENCE = 0.5
export const CLIENT_TRUST_DAYS = lasts('short')
/** How much more money clients bring for somebody who only wants the big ones, and how much rarer that makes them (1 = just as much). */
export const CLIENT_SIZE_PULL = 1.8
export const CLIENT_RARITY = 0.3
/** How much less gain they ask for on so much more money (1 = just as much less). */
export const CLIENT_BIG_ASK = 1.5
/** How much larger a share small money pays (1 = twice as much for half the money). */
export const CLIENT_SMALL_PAY = 0.7
/** How far the gain of a trader is usually off in one year, as a share of what they invest. */
export const CLIENT_GAIN_SPREAD = 0.07
/** What it costs to disappoint a client, next to what they would have paid. */
export const ANGRY_CLIENT = 0.5
/** What a new client seems worth next to the money of one, and how strongly a taste for small or big ones counts. */
export const MEET_WORTH = 0.012
export const MEET_PULL = 1.5
/** What somebody who finds the right tone gets on top. */
export const RIGHT_TONE_PAY = 0.5
/** How much more money a client brings the next time, up to so many times what is usual for the kind. */
export const GUEST_GROWTH = 1.25
export const GUEST_MOST = 2

/** How many clients who come back a firm can look after, and for how much reputation it is one more. */
export const CIRCLE_ROOM = 3
export const CIRCLE_REPUTATION = 15
/** How many more with a perfect client manager. It is more with small clients, and fewer with big ones. */
export const CIRCLE_BY_MANAGER = 3
/** How long a client keeps their money at home between two jobs. */
export const CLIENT_PAUSE_DAYS = lasts('medium', 0.5)
/** How much of the missing trust a good result brings, or a mere thank-you, and how much of the trust a bad one costs. */
export const TRUST_GAIN = 0.25
export const TRUST_THANKS = 0.08
export const TRUST_LOSS = 0.3
/** What a friend of a client trusts the firm with from the start. */
export const TRUST_OF_FRIENDS = 0.15
/** Which part of all they have clients bring at first, and with full trust. */
export const WEALTH_FIRST = 0.25
export const WEALTH_MOST = 0.75
/** How much more than a stranger somebody with full trust brings, next to what the trader handles. */
export const REGULAR_MONEY = 0.6
/** Money of the family that joins after a good result, with full trust. */
export const FAMILY_MONEY = 0.15
/** How fast clients get used to good results, and the least and most they ask for next to what is usual. */
export const CLIENT_CREEP = 0.25
export const CLIENT_ASK_RANGE = { min: 0.8, max: 2.5 } as const
/** How much more somebody pays with full trust, and for each time the usual wish on top. */
export const REGULAR_PAY = 0.15
export const HARD_WISH_PAY = 0.15
/** How often a happy client with full trust brings a friend. */
export const FRIEND_CHANCE = 0.3
/** What trust is worth when clients compare the firm with others, and what a safe bank pays, both as a gain per year. */
export const TRUST_WORTH = 0.1
export const BANK_GAIN = 0.02
/** Nobody believes that an index fund does more than this in a year. */
export const INDEX_BELIEF = 0.1
/** After so many times elsewhere, a client is gone. What they remember fades by half each time. */
export const CLIENT_AWAY_MOST = 3
export const KNOWN_HISTORY = 6

// Dealmakers. Who sells to them, and why, is in `sellers.ts`.
/** The part of the firm's money that they get if the player says nothing. */
export const DEAL_SHARE = 0.15
/** How much of their money goes into one deal, and how much more if they like it wild. */
export const DEAL_PART = 0.34
export const DEAL_PART_BOLD = 0.4
/** Nobody comes to the phone for less. */
export const MIN_DEAL = 500
/** They never buy more of all the shares that can be traded. */
export const DEAL_MOST_OF_FLOAT = 0.01
/** How long a perfect one looks for a seller with one part of their time, for shares and for a company without a stock. */
export const DEAL_FIND_DAYS = lasts('short', 0.4)
export const EARLY_FIND_DAYS = lasts('short', 1.5)
/** Out of how many they pick each time, and how many they can talk to at once. */
export const DEAL_SAMPLE = 12
export const DEAL_TALKS = 3
/** How long they talk to a seller, how soon that shows, and how long until somebody else buys it. */
export const DEAL_TALK_DAYS = lasts('short', 0.75)
export const DEAL_TRUST_DAYS = lasts('short', 0.3)
export const DEAL_RIVAL_DAYS = lasts('medium', 0.3)
export const DEAL_REVIEW_DAYS = lasts('moment', 2)
/** The most that a seller gives up for a perfect dealmaker with all their time. */
export const DEAL_HAGGLE = 0.08
/** A seller with too many shares sells for this much less. Others for more. */
export const LARGE_DISCOUNT = 0.03
/** They promise to keep what they buy for so long. */
export const DEAL_KEEP_DAYS = lasts('short', 2)
/** A deal has to promise this much. */
export const DEAL_HURDLE = 0.02
/** How far off a guess is, and how good a price that is too low looks (1 = as good as it says). */
export const DEAL_ERROR = 0.12
export const DEAL_GREED = 1
/** The same for a company without a stock, how far ahead they think, and how long they wait for the stock market. */
export const EARLY_ERROR = 0.4
export const EARLY_KEEP_DAYS = lasts('medium', 0.6)
export const EARLY_HORIZON_YEARS = EARLY_KEEP_DAYS / DAYS_PER_YEAR
/** How long a perfect one needs to get a company there, and how many more stocks than usual there may be. */
export const EARLY_OPEN_DAYS = lasts('medium', 0.3)
export const EARLY_ROOM = 12
/** What a found seller seems worth, as a share of the money for one deal. */
export const DEAL_WORTH = 0.06
export const EARLY_WORTH = 0.12
/** What somebody gets who has the last word, and what is off at the start for whoever is invited. */
export const LAST_WORD = 0.03
export const INVITATION_DISCOUNT = 0.08
/** How much longer talks take with a chess clock, and how much more comes out of them. */
export const PATIENT_TALKS = 1.5
/** How often a lucky coin helps, and at which loss. */
export const LUCKY_CHANCE = 0.5
export const LUCKY_LOSS = 0.08
/** Deals that the player can read about. */
export const DEAL_RESULTS = 12

// Systems engineers. What they do is in `engineering.ts`.
/** The most that perfect machines take off fees and slippage, and off what clumsy orders cost. */
export const MACHINE_FEES = 0.4
export const MACHINE_ORDERS = 0.7
/** How much more machines bring that run at their limit, and how much less careful ones. */
export const MACHINE_BOLD = 0.4
/** With a bold engineer they stand still about once in such a time, for so long, and everything costs more. */
export const OUTAGE_EVERY_DAYS = lasts('medium', 3)
export const OUTAGE_DAYS = lasts('short', 0.5)
export const OUTAGE_COSTS = 1.5
/** What programs still know about the rules after that. */
export const OUTAGE_CARE = 0.5
/** How soon a program gets to know a rule, and how much slower it forgets one. */
export const CARE_DAYS = lasts('short', 1.5)
export const CARE_FORGET = 4
/** An order that looks like a mistake waits for so long. */
export const HOLD_DAYS = lasts('short', 0.5)
/** How long another number is tried, and how long until the next one. */
export const TEST_DAYS = lasts('medium', 0.5)
export const TEST_PAUSE_DAYS = lasts('short', 0.7)
/** How far a try goes, and how far from the number of the player at most. */
export const TEST_STEP = 0.25
export const TUNE_RANGE = 2
/** How much bolder engineers try larger steps for a shorter time. */
export const TEST_BOLD = 0.4
/** What a program forgets with every new number. */
export const TEST_BUGS = 0.2
export const ENGINEER_REVIEW_DAYS = lasts('moment', 2)
/** What a perfect program does for a trader: how much more money they handle, and how much less time they need. */
export const PROGRAM_BOOK = 0.6
export const PROGRAM_SPEED = 0.5
/** Nobody gets faster than this, whatever perks say. */
export const PROGRAM_MOST_SPEED = 0.6
/**
 * What a trader seems to earn more by needing no time at all. Measured on 2026-12-25: half
 * the time brought 26% more, 12 games of 4 market years with four traders.
 */
export const SPEED_GAIN = 0.5
/** How much more bold engineers go for speed, and careful ones for money. */
export const PROGRAM_BOLD = 0.4
/** How soon a program gets to know a trader. */
export const PROGRAM_DAYS = lasts('medium')
/** What programs still know when the mood of the market changes, because they were written for the old one. */
export const PROGRAM_MOOD = 0.4
/** What the money of a trader seems to earn per year when an engineer divides their time. */
export const PROGRAM_WORTH = 0.1
/**
 * What a rule that is looked after seems worth per year, as a share of the money in its reach.
 * Measured on 2026-12-25: about $400 a year with $130,000.
 */
export const RULE_WORTH = 0.003
/** How often a trader buys and sells everything once in a market year, about. */
export const TURNOVER = 1.4

/** What a hedge fund is called if the player picks no name. */
export const USUAL_FUND_NAME = 'My hedge fund'

// The small beginning of the player's company. Its places, tools and people are in `startup.ts`.
export const STARTUP_CASH = 2_500
/** What one person at usual speed makes per minute in the garage, in dollars at usual prices. */
export const STARTUP_OUTPUT = 480
/** Share of those in reach who know the company on its first day in a place. */
export const STARTUP_KNOWN = 0.12
/** How long one order takes, at least and at most. */
export const STARTUP_ORDER_DAYS: readonly [number, number] = [lasts('short', 0.3), lasts('short', 1.3)]
/** How many customers ask at the same time, and how far their prices and wishes are apart. */
export const STARTUP_OFFERS = 3
export const STARTUP_PRICE_SPREAD = 0.2
export const STARTUP_STANDARD_SPREAD = 8
/** How much skill makes the difference between hardly ever and nearly always good enough. */
export const STARTUP_STANDARD_SCALE = 9
/** What is paid for work that is not good enough. */
export const STARTUP_POOR_PAY = 0.35
/** Work of someone at skill 99, compared with someone at 1. */
export const STARTUP_SKILL_SPEED = 1
/** Skill for each finished order of a beginner, and where practice alone stops helping. */
export const STARTUP_SKILL_GAIN = 0.45
export const STARTUP_SKILL_LIMIT = 60
/** Part of the price that material costs in a business without any margin. A better margin lowers it. */
export const STARTUP_MATERIALS = 0.45
/** What the bank wants to see before it pays for a hall, for a loan of `STARTUP_DEPOSIT_LOAN`. Grows with its root. */
export const STARTUP_DEPOSIT = goalPrice('small', 'long', 0.6)
export const STARTUP_DEPOSIT_LOAN = 5_000_000
export const STARTUP_RESULTS_KEPT = 8
/** How much higher the first level of the brand is if everyone around knew the company. 0.4 = 40%. */
export const STARTUP_NAME_HEAD_START = 0.4
/** How many people offer their help at the same time. */
export const HELPERS_AT_ONCE = 3
/** How far speed, share and care of one helper are from others of their kind. */
export const HELPER_SPREAD = 0.1
export const HELPER_CARE_SPREAD = 2

// Extra teams -----------------------------------------------------------------

/** How often a chief looks at the team. Each time they do one thing: hire, replace or teach. */
export const CHIEF_REVIEW_DAYS = lasts('medium', 0.5)
/** Part of all the money of the firm that a new team may have, and the most that one can get. */
export const TEAM_USUAL_SHARE = 0.1
export const TEAM_MOST_SHARE = 0.5
/**
 * Part of the money of the team that a chief spends on one person at most, and on one course.
 * With more for courses, a team paid more for them than its people could ever bring.
 */
export const TEAM_SPEND_SHARE = 0.05
/** What the player can allow a chief to pay for one person instead, as a share of the money of the team. */
export const TEAM_SPEND_CHOICES: readonly number[] = [0.02, 0.05, 0.1, 0.25]
/** News of the same kind within this many days is one line in the story of a team. */
export const TEAM_STORY_DAYS = lasts('medium', 1.5)
export const TEAM_COURSE_SHARE = 0.01
/** Part of new gains that the chief keeps. */
export const CHIEF_GAIN_SHARE = 0.1
/** How many people a chief meets for a seat: beginners, and people who worked elsewhere before. */
export const TEAM_MEETS = { beginners: 3, experienced: 1 } as const
/** Best skill of somebody with experience. */
export const TEAM_EXPERIENCED_SKILL = { min: 50, max: 78 } as const
/** What somebody must be worth in points for an empty seat, and by how much better for one that is taken. */
export const TEAM_LEAST_WORTH = 25
export const TEAM_REPLACE_HURDLE = 15
/** What a level counts in points, because experience is more than skill. */
export const TEAM_LEVEL_WORTH = 0.3
/** Chance at each look that somebody of skill 60 gets an offer from elsewhere, and how much more often the best do. */
export const TEAM_OFFER_CHANCE = 0.01
export const TEAM_OFFER_SKILL = 3
/** How long they think about it. */
export const TEAM_OFFER_DAYS = lasts('medium')
/** What keeps people in a team: habit, a perfect chief, and good spirits. An offer pulls with 0 to 1. */
export const TEAM_BOND = { habit: 0.15, chief: 0.8, morale: 0.4 } as const
/** Best skill from which on people talk about somebody. */
export const TEAM_STAR_SKILL = 85
/** What it costs in trust to take somebody away from a chief. */
export const TEAM_TAKE_TRUST = 0.12
/** How strong the character is that a chief was born with. */
export const CHIEF_CHARACTER = 0.7
export const TEAM_LOG_LENGTH = 40

/** How long one round of the ranking takes, and how many of the last ones count. One lucky round changes little. */
export const RANK_ROUND_DAYS = lasts('medium', 3)
export const RANK_ROUNDS = 4
/** A team has to do better by this part to pass another one. Without it, two equal teams would change places all the time. */
export const RANK_LEAD = 0.05

/**
 * How well a trader or analyst leads at first. It is mostly a talent that has nothing to do with
 * their old job, and partly experience: half of `level` is there at level `halfLevel`.
 */
export const VETERAN_LEADERSHIP = { base: 12, talent: 38, level: 30, halfLevel: 25 } as const
/** They judge people about as well as they did their old job. */
export const VETERAN_JUDGMENT = 0.8
/** Part of their levels that also counts as a chief. */
export const VETERAN_LEVELS = 0.5
/** Points between the best and the worst that a stranger may turn out to be as a chief. */
export const VETERAN_GUESS_WIDTH = 24
/** Part of the people who want to lead, and what it does to their morale to be asked. */
export const VETERAN_KEEN = 0.55
export const VETERAN_MORALE = { keen: 0.15, unwilling: -0.2 } as const
/** Chance at each look that a team without a chief picks one of its own. */
export const STEP_UP_CHANCE = 0.3

// Goals in life ---------------------------------------------------------------

/** How strongly a goal pulls if the player stands behind it, where 1 is without the player. */
export const GOAL_BACKED = 1.6
/** How many people the player can stand behind at once. */
export const GOAL_BACKS = 2
/** What it adds to the morale somebody settles at: support, a goal that has to wait, and how the last one ended. */
export const GOAL_MOOD = { back: 0.05, aside: -0.08, reached: 0.1, failed: -0.05 } as const
/** How long somebody is proud, or gets over it, before they want something new. */
export const GOAL_PAUSE_DAYS = lasts('medium', 0.5)
/** After that, a goal that the player asked them to leave is forgotten. */
export const GOAL_FORGET_DAYS = lasts('medium', 1)
/** Each goal that somebody has reached makes the next one so much larger. */
export const GOAL_GROWTH = 0.3
/** Usual time that a goal about money takes. */
export const GOAL_MONEY_DAYS = lasts('long', 0.5)
/** How much more than at their usual pace they want to earn until then. */
export const GOAL_MONEY_STRETCH = 1.15
/** How likely the good trades in a row are that somebody hopes for. */
export const GOAL_STREAK_LUCK = 0.2
export const GOAL_STREAK = { min: 4, max: 40 } as const
/** Gain of one trade that people talk about at first. */
export const GOAL_BIG_WIN = 0.4
/** A colleague who brings so much more is out of reach. */
export const GOAL_RIVAL_REACH = 3
/** Levels that a student should gain. */
export const GOAL_STUDENT_LEVELS = 5
/** Part of the wage that people put aside for a course. */
export const STUDY_SAVINGS = 0.5
/** How long the first chief keeps everybody, and what a team wants to earn, as a part of its money. */
export const GOAL_TOGETHER_DAYS = lasts('long', 0.5)
export const GOAL_TEAM_GAIN = 0.05
/** What people like by nature, next to what suits them now. */
export const GOAL_TASTE = 0.6
/** Nobody wants the same again at once. */
export const GOAL_AGAIN = 0.6
/** How much an industry of their dreams pulls at the choice of a focus. Compare `FOCUS_WISH`. */
export const FOCUS_DREAM = 5
/** Time to get into the industry of their dreams, and what they need there next to somebody who never leaves it. */
export const GOAL_FIELD_START_DAYS = lasts('long', 0.5)
export const GOAL_FIELD_SLOWER = 1.5
/** How much the industry that someone likes by nature weighs in choosing a dream, next to a random 0 to 1. At 0.6 it wins about 7 times in 10. */
export const GOAL_FIELD_LIKED = 0.6
export const GOALS_REMEMBERED = 8

// Rival firms -----------------------------------------------------------------

/** How many other firms there are at once. Each costs as much computing time as its people. */
export const RIVAL_COUNT = 1
/** How long it takes until another firm opens after one has closed. */
export const RIVAL_GAP_DAYS = lasts('medium', 2)
/** Skill of a founder at judging people on the first day, what they get to in the end, and how long two thirds of the way take. */
export const FOUNDER_SKILL = { min: 28, max: 50 } as const
export const FOUNDER_LIMIT = { min: 60, max: 88 } as const
export const FOUNDER_LEARN_DAYS = lasts('veryLong', 3)
/** Part of what the firm is worth above its best that the founder lives on. */
export const FOUNDER_GAIN_SHARE = 0.15
/** How many people a founder meets for a seat whom the player did not take or let go, next to the usual ones. */
export const RIVAL_MEETS_KNOWN = 2
/** Part of the cash that a founder spends on one person, one item or one course at most. */
export const RIVAL_SPEND_SHARE = 0.35
/** How long the money has to last with a new person, and below which time somebody has to go. */
export const RIVAL_HIRE_RUNWAY_DAYS = lasts('medium', 3)
export const RIVAL_LEAST_RUNWAY_DAYS = lasts('medium')
/** How many times the price of an office a founder wants to have. Bold ones need less, careful ones more. */
export const RIVAL_OFFICE_CUSHION = 2
/** A founder wants to know everybody by name, so this is the largest office that they move into. */
export const RIVAL_LARGEST_OFFICE = 'boutique-city-office'
/** Below this part of what a new firm starts with, a founder without any shares gives up. */
export const RIVAL_BROKE_SHARE = 0.02
/** How long somebody without a job looks for a new one. */
export const HUNTER_DAYS = lasts('medium', 2)
/** Price of somebody with experience, as if each level were that many points of skill. */
export const HUNTER_LEVEL_SKILL = 0.3
/** What it costs to ask somebody over, next to what they would cost without a job. */
export const ASK_OVER_PRICE = 3
/** What pulls at somebody whom the player asks: habit, a firm that is ten times larger up to a limit, and having been turned down before. */
export const ASK_OVER_PULL = { habit: -0.25, size: 0.15, mostSize: 0.3, pride: -0.1 } as const
/** What keeps people at a rival, or drives them away: a perfect founder, and perfect spirits. */
export const RIVAL_BOND = { founder: 0.6, morale: 0.4 } as const
/** How long somebody who said no does not want to be asked again. */
export const ASK_AGAIN_DAYS = lasts('medium', 3)
/** How often a rival notes how it does, and how many of these are kept. */
export const RIVAL_NOTE_DAYS = lasts('medium', 0.5)
export const RIVAL_HISTORY_LENGTH = 120

// A larger and deeper market.

/** The market that the rates of news and deals were made for. More stocks bring as much more news. */
export const USUAL_WORLD = { stocks: 179, sectors: 10 }
/** Part of all companies up to which one is small or middling. The rest are the largest. */
export const CAP_TIERS = { micro: 0.6, mid: 0.88 }
/** How much sooner or later analysts hear news of a company from their own city or from elsewhere. */
export const HOME_NEWS = { home: 1.25, away: 0.95 }

/** What the comparison with its rivals can add to or take from a stock in somebody's eyes. */
export const PEER_DOUBT = 0.04
/** How much of it is each part. They add up to 1. */
export const PEER_PARTS = { value: 0.5, health: 0.3, momentum: 0.2 }
/** From this part of all tradable shares in the hands of trading firms on, a stock feels crowded. */
export const CROWDED_FROM = 0.08
/** How much worse it looks once they hold `MOST_OF_FLOAT`. */
export const CROWD_DOUBT = 0.12
/** Whoever looks outside their field sees stocks with something in common so much sooner than others. */
export const AWAY_NEAR = { tag: 6, sector: 3, fund: 1.5 }
/** Stocks that a trader looks at closely on one day. The rest of a longer list gets its turn on the next. */
export const CLOSE_LOOKS = 60

/** Ticks between two prices of a stock that nobody holds or studies. */
export const COLD_TICKS = 5

// Spin-offs on the stock market.
/** How often one happens per year for each missing stock, if somebody could do it. */
export const SPIN_OFF_RATE = timesPerYear('short', 2)
/** The part has to be this much of the company, at least and at most. */
export const SPIN_OFF_PART = { least: 0.1, most: 0.45 }
/** What a company with a single product gives up if it is a giant. */
export const SPIN_OFF_GIANT = 0.2
/** Turning points that the page of a company remembers. */
export const CHRONICLE_LENGTH = 4

// What companies say about the future, and deals that are only talked about.
/** How much of the gap between what it could sell and what it sells a company promises, and the most, as growth per year. */
export const GUIDANCE_PART = 0.2
export const GUIDANCE_LIMIT = 0.1
/** From this change of the outlook on, it is worth a word. */
export const GUIDANCE_CUT = 0.02
/** How long a lowered outlook makes a stock nervous, how much more it swings, and how it tires its traders. */
export const GUIDANCE_DAYS = lasts('short', 0.5)
export const GUIDANCE_SWINGS = 1.6
export const GUIDANCE_STRESS = { each: 0.1, most: 0.3 }
/** A rumour of a deal: how long it goes around, how often it is true, and how much of the offer people pay on it. */
export const RUMOUR_TICKS = lastsTicks('short')
export const RUMOUR_TRUE = 0.7
export const RUMOUR_HOPE = 0.35
/** The most of its shares that a company buys back, and what is left of that after each round of reports. */
export const MOST_BOUGHT_BACK = 0.15
export const BOUGHT_BACK_LEFT = 0.97
