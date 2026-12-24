/// <reference types="vite/client" />
import { expect, test } from 'vitest'
import { lasts, lastsTicks, PACE, timesPerYear } from '../src/data/pace'

const sources = import.meta.glob<string>('../src/data/*.ts', { query: '?raw', import: 'default', eager: true })

/** Names that say how long something takes or how often it happens. */
const CONSTANT = /^export const ([A-Z_]*(?:DAYS|TICKS|SECONDS|MINUTES|YEARS|PER_YEAR|INTERVAL|RATE)[A-Z_]*) = [{(]?.*\d/gm
const FIELD = /\b(\w*(?:[dD]ays|[tT]icks|timesPerYear|[sS]econds|[mM]inutes)|years): \d/g

/**
 * Times from before there was a pace. They move to `PACE` one part of the game at a time.
 * This list may only get shorter: something new picks a step with `lasts`.
 */
const NOT_MOVED: Readonly<Record<string, readonly string[]>> = {
  'assets.ts': ['payoutIntervalTicks'],
  'automation.ts': ['cooldownTicks'],
  'clients.ts': ['days'],
  'config.ts': [
    'AFK_BRIEFING_SECONDS', 'AFK_IDLE_MINUTES', 'AFK_PACE_DAYS',
    'AUTOMATION_CHECK_INTERVAL_TICKS', 'BANKRUPTCY_LOSS_DAYS', 'BRIEFING_MIN_DAYS',
    'BURNOUT_RATE', 'BURNOUT_RECOVERY_RATE', 'CLEANING_INTERVAL_DAYS', 'CLEANLINESS_DAYS',
    'CLIENT_ARRIVAL_DAYS', 'CLIENT_DISAPPOINTED_DAYS', 'CLIENT_STAY_DAYS', 'CONTRACT_DAYS',
    'DESK_HORIZON_DAYS', 'EVENT_LEAD_DAYS', 'EXTRA_MONEY_DAYS', 'FIND_OPEN_DAYS',
    'FIRST_LEADER_RATE', 'FLEET_HORIZON_YEARS', 'FOCUS_DAYS', 'FOCUS_WISH_DAYS', 'FOUNDING_RATE',
    'FREIGHT_PRICE_MEMORY_DAYS', 'FUND_QUARTER_DAYS', 'FUND_REVIEW_DAYS', 'GROWTH_HOPE_YEARS',
    'HAPPENING_DAYS', 'HIDDEN_TRAIT_MIN_DAYS', 'HIRING_HORIZON_DAYS', 'HIRING_INTERVAL_DAYS',
    'HOUSEKEEPING_REVIEW_DAYS', 'INSIGHT_FULL_DAYS', 'INTERVIEW_DAYS', 'INTERVIEW_INTERVAL_DAYS',
    'INTERVIEW_SKILL_DAYS', 'KNOWLEDGE_DAYS', 'LEADER_CHANGE_RATE', 'LEADER_FAILURE_RATE',
    'LEADER_LINE_YEARS', 'LEADER_REVIEW_DAYS', 'LISTING_RATE', 'LOGISTICS_INTERVAL_DAYS',
    'MARKETING_PLAN_DAYS', 'MEAN_REVERSION_PER_YEAR', 'MOOD_DAYS', 'MORALE_DRIFT_RATE',
    'PRICE_MOVES_DAYS', 'PRODUCTION_INTERVAL_DAYS', 'QUALITY_DELAY_DAYS', 'QUIT_RATE_MIN',
    'QUIT_RATE_UNHAPPY', 'REPORT_INTERVAL_DAYS', 'RESEARCH_HORIZON_YEARS',
    'RESEARCH_INTERVAL_DAYS', 'RESEARCH_PLAN_DAYS', 'RESEARCH_YEARS', 'RISK_REVIEW_DAYS',
    'RISK_STOP_DAYS', 'RUMOURS_PER_YEAR', 'SCOUT_HORIZON_YEARS', 'SCOUT_INTERVAL_DAYS',
    'SEAT_CLOSE_DAYS', 'SEAT_REVIEW_DAYS', 'SHIFT_REVIEW_DAYS', 'STAKE_HISTORY_DAYS',
    'TEAM_GROWTH_YEARS', 'TEAM_REVIEW_DAYS', 'TRAINING_HORIZON_DAYS', 'TRAINING_INTERVAL_DAYS',
    'TRUCK_LIFE_YEARS', 'VISITOR_STAY_DAYS', 'VISIT_DAYS', 'WATCHLIST_DAYS',
  ],
  'equipment.ts': ['macroLeadTimeTicks'],
  'events.ts': ['durationDays', 'timesPerYear'],
  'freight.ts': ['days'],
  'goods.ts': ['delayDays'],
  'industries.ts': ['buildDays'],
  'mines.ts': ['permitDays', 'years'],
  'offices.ts': ['macroLeadTimeTicks'],
  'recruits.ts': ['RECRUIT_ARRIVAL_DAYS', 'RECRUIT_STAY_DAYS'],
  'regimes.ts': ['maxDays', 'minDays'],
  'sites.ts': ['permitDays', 'sectionDays'],
  'skillLines.ts': ['macroLeadTimeTicks'],
  'skillTrees.ts': ['macroLeadTimeTicks'],
  'staff.ts': ['macroLeadTimeTicks'],
  'traits.ts': ['macroLeadTimeTicks'],
}

/** Named like a time, but a price, a count or a matter of the program. */
const NO_TIME = [
  'AUTOSAVE_INTERVAL_MS', 'BASE_FEE_RATE', 'BASE_SLIPPAGE_RATE', 'KEY_RESET_COST_YEARS',
  'LATE_POINT_INTERVAL', 'MAX_CATCH_UP_SECONDS', 'RESET_COST_SALARY_MINUTES',
]

const getNames = (code: string): string[] =>
  [...new Set([...code.matchAll(CONSTANT), ...code.matchAll(FIELD)].map(([, name]) => name ?? ''))]
    .filter((name) => !NO_TIME.includes(name))
    .sort()

test('whatever takes time picks a step of the pace', () => {
  const found = Object.entries(sources).flatMap(([path, code]) => {
    const file = path.replace(/^.*\//, '')
    return file === 'pace.ts' ? [] : getNames(code).map((name) => `${file}: ${name}`)
  })
  const known = Object.entries(NOT_MOVED).flatMap(([file, names]) => names.map((name) => `${file}: ${name}`))
  expect(found.filter((name) => !known.includes(name)), 'Use lasts() or timesPerYear() of src/data/pace.ts').toEqual([])
  expect(known.filter((name) => !found.includes(name)), 'Moved or gone, so take it off the list').toEqual([])
})

test('steps follow each other without a gap', () => {
  const seconds = Object.values(PACE).map((step) => step.seconds)
  expect(seconds).toEqual([...seconds].sort((a, b) => a - b))
  expect(lasts('short')).toBe(60)
  expect(lastsTicks('short', 2)).toBe(2_400)
  expect(timesPerYear('medium')).toBeCloseTo(252 / 600)
  expect(() => lasts('short', 10)).toThrow('another step')
})
