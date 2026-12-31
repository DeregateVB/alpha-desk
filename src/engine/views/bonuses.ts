import { TICKS_PER_SECOND } from '../../data/config'
import { MISTAKES } from '../../data/mistakes'
import { SITUATIONS } from '../../data/situations'
import { LEANING_WORDS } from '../../data/wishes'
import type { CompanyModifiers, FactoryModifiers, GameModifiers, Perk, PersonModifiers } from '../../types/game'
import type { LeaningId } from '../decision'

/** Bonuses in words, for every pipeline. */

export interface BonusView {
  label: string
  /** Change from normal: -0.1 = 10% less. Null for `seconds`. */
  change: number | null
  seconds: number | null
  /** The system it feeds is not in the game yet. */
  dormant: boolean
  /** Skill points instead of a change. */
  points?: number
  /** Something without a number. The label says it all. */
  isPlain?: boolean
  /** It only counts at certain moments, such as "the market falls". */
  when?: string
}

/** Every bonus the UI shows, in order. Dormant ones feed systems not in the game yet. */
export const BONUS_INFO: readonly {
  key: keyof GameModifiers
  label: string
  inSeconds?: boolean
  /** A plain sum instead of a factor. */
  isOffset?: boolean
  isLessBetter?: boolean
  dormant?: boolean
}[] = [
  { key: 'slippageMult', label: 'Slippage', isLessBetter: true },
  { key: 'feeMult', label: 'Fees', isLessBetter: true },
  { key: 'clumsyMult', label: 'Cost of clumsy orders', isLessBetter: true },
  { key: 'dividendYieldMult', label: 'Dividends' },
  { key: 'bookLimitMult', label: 'Money traders handle' },
  { key: 'traderXpMult', label: 'Trader XP' },
  { key: 'analystXpMult', label: 'Analyst XP' },
  { key: 'burnoutRateMult', label: 'Burnout speed', isLessBetter: true },
  { key: 'moraleOffset', label: 'Morale', isOffset: true },
  { key: 'automationTickSpeedMult', label: 'Automation speed' },
  { key: 'macroLeadTimeTicks', label: 'Macro warning', inSeconds: true },
]

/** Bonuses for one person, in the order the UI shows them. */
const PERSON_BONUS_LABELS: Readonly<Record<keyof PersonModifiers, string>> = {
  outputMult: 'Output',
  studyMult: 'Care when studying',
  breadthMult: 'Stocks they follow',
  channelMult: 'Thoughts side by side',
  bookLimitMult: 'Money handled well',
  positionShareMult: 'Size per idea',
  temptationMult: 'Falls for hype',
  researchMult: 'Help for traders',
  cautionMult: 'Worry about large trades',
  stopDaysMult: 'Length of a stop',
  cleaningMult: 'Work per cleaner',
  hostMult: 'Help for people',
  breakMult: 'Recovery on breaks',
  rentMult: 'Rent of the office',
  findDealMult: 'Finds blocks of shares',
  earlyDealMult: 'Finds companies before they go public',
  haggleMult: 'Bargaining with sellers',
  machineMult: 'Machines and speed of programs',
  careMult: 'How well programs know their work',
  testMult: 'Speed of tests and new programs',
  meetMult: 'New clients',
  dealMult: 'Better pay by bargaining',
  patienceMult: 'Patience of clients',
  slipMult: 'Lost by clumsy orders',
  lookMult: 'Time to study a trade',
  newsMult: 'Sense for news',
  scoutMult: 'Eye for hidden gems',
  momentMult: 'Special moments',
  teachingMult: 'Help for a student',
  inviteMult: 'People met per invitation',
  starMult: 'Recruits with a rare born trait',
  insightMult: 'Found out per talk',
  backingMult: 'Money for whom they back',
  watchMult: 'Orders checked',
  crisisMult: 'Skill in a falling market',
  bondMult: 'Gain from knowing a trader well',
  digMult: 'News and finds from their own work',
  coachingMult: 'Lessons for whom they back',
  reviewMult: 'How often they decide again',
  macroFocusMult: 'On the whole portfolio',
  sectorFocusMult: 'On a sector',
  tickerFocusMult: 'On one ticker',
  xpMult: 'Own XP',
  burnoutRateMult: 'Own burnout speed',
  salaryMult: 'Salary',
}

/** Bonuses for a factory, in the order the UI shows them. */
export const FACTORY_BONUS_LABELS: Readonly<Record<keyof FactoryModifiers, string>> = {
  growthMult: 'Growth it can take',
  wordOfMouthMult: 'New customers',
  buildTimeMult: 'Time to build',
  sideJobMult: 'Skill in vacant jobs',
  workMult: 'Work per person',
  lineOutputMult: 'Output per line',
  lineUpkeepMult: 'Upkeep of lines',
  siteUpkeepMult: 'Upkeep of sites',
  keySalaryMult: 'Wages of key people',
  trainedHiresMult: 'Trained new people',
  hireCostMult: 'Cost of hiring and firing',
  workerWageMult: 'Wages of workers',
  coursePriceMult: 'Price of courses',
  trainedOutputMult: 'Work per trained person',
  freightNeedMult: 'Trucks needed',
  researchPriceMult: 'Cost of research',
  catchUpPriceMult: 'Cost of catching up',
}

/** Bonuses for a subsidiary, in the order the UI shows them. */
export const COMPANY_BONUS_LABELS: Readonly<Record<keyof CompanyModifiers, string>> = {
  costMult: 'Costs',
  growthMult: 'Growth it can take',
  researchPriceMult: 'Cost of research',
  supplyMult: 'What you save on its goods',
  teamSkillMult: 'Skill of people found',
  teamWageMult: 'Wages of the team',
}

export const getFactoryBonuses = (modifiers: Partial<FactoryModifiers>): BonusView[] =>
  (Object.keys(FACTORY_BONUS_LABELS) as (keyof FactoryModifiers)[]).flatMap((key) => {
    const value = modifiers[key]
    if (value === undefined) return []
    return { label: FACTORY_BONUS_LABELS[key], change: value - 1, seconds: null, dormant: false }
  })

const getOwnBonuses = (modifiers: Partial<PersonModifiers>): BonusView[] =>
  (Object.keys(PERSON_BONUS_LABELS) as (keyof PersonModifiers)[]).flatMap((key) => {
    const value = modifiers[key]
    if (value === undefined) return []
    return { label: PERSON_BONUS_LABELS[key], change: value - 1, seconds: null, dormant: false }
  })

/** What a perk makes somebody see better or worse, and what it draws them to. */
function getPartBonuses({ sees = {}, leanings = {} }: Pick<Perk, 'sees' | 'leanings'>): BonusView[] {
  const eyes = Object.entries(sees).map(([id, points]) => ({ label: MISTAKES[id]?.name ?? id, change: null, seconds: null, dormant: false, points }))
  const tastes = (Object.entries(leanings) as [LeaningId, number][]).map(([id, amount]) => ({
    label: LEANING_WORDS[id][amount > 0 ? 'more' : 'less'].trait, change: null, seconds: null, dormant: false, isPlain: true,
  }))
  return [...eyes, ...tastes]
}

/** Everything a perk does: for the person, the firm, the factory and the subsidiary. */
export function getPerkBonuses(perk: Perk): BonusView[] {
  const { modifiers, firmModifiers = {}, factoryModifiers = {}, companyModifiers = {} } = perk
  const company = (Object.keys(COMPANY_BONUS_LABELS) as (keyof CompanyModifiers)[]).flatMap((key) => {
    const value = companyModifiers[key]
    if (value === undefined) return []
    return { label: COMPANY_BONUS_LABELS[key], change: value - 1, seconds: null, dormant: false }
  })
  const factory = getFactoryBonuses(factoryModifiers)
  const own = getOwnBonuses(modifiers)
  const firm = getBonusViews(firmModifiers).map((bonus) => ({ ...bonus, label: `Firm: ${bonus.label}` }))
  const always = [...company, ...factory, ...own, ...firm, ...getPartBonuses(perk)]
  const later = (perk.parts ?? []).flatMap((part) =>
    [...getOwnBonuses(part.modifiers ?? {}), ...getPartBonuses(part)].map((bonus) => ({ ...bonus, when: SITUATIONS[part.when] })),
  )
  return [...always, ...later]
}

/** Skips the bonuses that `mods` does not name. */
export function getBonusViews(mods: Partial<GameModifiers>): BonusView[] {
  return BONUS_INFO.flatMap(({ key, label, inSeconds = false, isOffset = false, dormant = false }) => {
    const value = mods[key]
    if (value === undefined) return []
    return {
      label,
      change: inSeconds ? null : isOffset ? value : value - 1,
      seconds: inSeconds ? value / TICKS_PER_SECOND : null,
      dormant,
    }
  })
}
