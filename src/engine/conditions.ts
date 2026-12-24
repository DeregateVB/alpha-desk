import {
  CLEANER_AREA,
  CLEANLINESS_DAYS,
  DAYS_PER_YEAR,
  DIRT_WEAR,
  MOOD_CLEAN_ENOUGH,
  MOOD_DAYS,
  MOOD_FROM_CLEANLINESS,
  MOOD_FROM_LEADER,
  MOOD_FROM_OVERTIME,
  MOOD_FROM_SHIFT,
  MOOD_FROM_SHORTAGE,
  NORMAL_MOOD,
  QUIT_RATE_MIN,
  QUIT_RATE_UNHAPPY,
  SHIFT_DIRT,
  WORK_FROM_MOOD,
} from '../data/config'
import { SITE_UPGRADES_BY_ID } from '../data/siteUpgrades'
import type { CompanyState, FactorySite, FactoryState, SiteUpgrade } from '../types/game'
import { getShiftShare } from './bigOrders'
import { getIndustry, getSiteBranch } from './factory'
import { getDutySkill } from './plants'
import { stackModifiers } from './stacking'
import { countWorkers, getPeopleNeeded, loseWorkers } from './workforce'
import { onlyOn } from './switches'

/**
 * What it is like to work in a factory. Lines make dirt, cleaners remove it, and the
 * people like their work more or less. Mood and cleanliness follow slowly what the
 * place deserves, so a change needs time to show.
 */

// Upgrades --------------------------------------------------------------------

export const getSiteUpgrades = ({ upgrades }: FactorySite): SiteUpgrade[] =>
  upgrades.flatMap((id) => SITE_UPGRADES_BY_ID.get(id) ?? [])

type UpgradeEffects = Required<SiteUpgrade['effects']>

const NO_EFFECTS: Readonly<UpgradeEffects> = { mood: 0, dirtMult: 1, lineUpkeepMult: 1 }

/** Upgrades serve the lines on their own site, so this is an average over all lines. */
function getUpgradeEffects({ sites }: FactoryState): UpgradeEffects {
  const lines = sites.reduce((sum, site) => sum + site.lines, 0)
  const average = { ...NO_EFFECTS }
  if (lines === 0) return average
  for (const site of sites) {
    const { mood, dirtMult, lineUpkeepMult } = stackModifiers(
      NO_EFFECTS,
      onlyOn('siteUpgrade', getSiteUpgrades(site)).map(({ effects }) => effects),
      new Set(['mood'] as const),
    )
    const share = site.lines / lines
    average.mood += share * mood
    average.dirtMult += share * (dirtMult - 1)
    average.lineUpkeepMult += share * (lineUpkeepMult - 1)
  }
  return average
}

// Dirt ------------------------------------------------------------------------

/** Cleaners it takes to keep everything spotless. Faster lines make more dirt. */
export function getCleanersNeeded(factory: FactoryState): number {
  const area = factory.sites.reduce(
    (sum, site) => sum + site.lines * getSiteBranch(factory, site).line.area,
    0,
  )
  const shift = 1 + SHIFT_DIRT * getShiftShare(factory)
  return (area * factory.pace * shift * getUpgradeEffects(factory).dirtMult) / CLEANER_AREA
}

/** Where cleanliness ends up with the cleaners of today. 1 = spotless. */
function getCleanlinessTarget(factory: FactoryState): number {
  const needed = getCleanersNeeded(factory)
  return needed > 0 ? Math.min(1, factory.cleaners / needed) : 1
}

/** Dirty lines stand still more often, and what they make is thrown away. */
export const getDirtOutput = (factory: FactoryState): number =>
  1 - getIndustry(factory).dirtLoss * (1 - factory.cleanliness)

export const getWear = (factory: FactoryState): number =>
  getUpgradeEffects(factory).lineUpkeepMult * (1 + DIRT_WEAR * (1 - factory.cleanliness))

// Mood ------------------------------------------------------------------------

/** What makes people like their work. A higher wage or safety would be one more entry. */
const MOOD_SOURCES: readonly {
  label: string
  /** For the wiki. */
  note: string
  getMood: (company: CompanyState, factory: FactoryState) => number
}[] = [
  { label: 'Site upgrades', note: 'A canteen or daylight lifts it.', getMood: (_company, factory) => getUpgradeEffects(factory).mood },
  {
    label: 'Cleanliness',
    note: 'A clean place lifts it, and dirt spoils it.',
    getMood: (_company, { cleanliness }) =>
      MOOD_FROM_CLEANLINESS * (cleanliness - MOOD_CLEAN_ENOUGH),
  },
  {
    label: 'Whoever leads them',
    note: 'A good boss lifts it, and a weak one spoils it.',
    getMood: (_company, factory) =>
      MOOD_FROM_LEADER * (((getDutySkill(factory, 'leadership') ?? 50) - 50) / 50),
  },
  {
    label: 'Fast lines',
    note: 'Faster than normal spoils it.',
    getMood: (_company, { pace }) => -MOOD_FROM_OVERTIME * Math.max(0, pace - 1),
  },
  {
    label: 'Extra shifts',
    note: 'Work at night for a big order spoils it until the shift is over.',
    getMood: (_company, factory) => -MOOD_FROM_SHIFT * getShiftShare(factory),
  },
  {
    label: 'Too few people',
    note: 'The rest have to do more, which spoils it.',
    getMood: (company) => {
      const needed = getPeopleNeeded(company)
      if (!company.workers || needed <= 0) return 0
      return -MOOD_FROM_SHORTAGE * Math.max(0, 1 - countWorkers(company.workers) / needed)
    },
  },
]

/** What can move the mood, for the wiki. */
export const getMoodNotes = () => MOOD_SOURCES.map(({ label, note }) => ({ name: label, text: note }))

/** Every reason for the mood, as a change from normal. */
export const getMoodReasons = (company: CompanyState, factory: FactoryState) =>
  MOOD_SOURCES.map(({ label, getMood }) => ({ label, change: getMood(company, factory) }))

const clampShare = (value: number): number => Math.min(1, Math.max(0, value))

const getMoodTarget = (company: CompanyState, factory: FactoryState): number =>
  clampShare(
    getMoodReasons(company, factory).reduce((sum, { change }) => sum + change, NORMAL_MOOD),
  )

/** What people get done because of their mood. 1 = normal. */
export const getMoodWork = ({ mood }: FactoryState): number =>
  1 + WORK_FROM_MOOD * (mood - NORMAL_MOOD)

/** Share of the workers who quit in a year. The hiring manager has to replace them. */
export const getQuitRate = ({ mood }: FactoryState): number =>
  QUIT_RATE_MIN + QUIT_RATE_UNHAPPY * (1 - mood) ** 2

// Over time -------------------------------------------------------------------

/** One day at work: dirt, mood and people who quit. */
export function updateConditions(company: CompanyState): CompanyState {
  const { factory, workers } = company
  if (!factory || factory.sites.every(({ lines }) => lines === 0)) return company
  const cleanliness =
    factory.cleanliness + (getCleanlinessTarget(factory) - factory.cleanliness) / CLEANLINESS_DAYS
  const mood = factory.mood + (getMoodTarget(company, factory) - factory.mood) / MOOD_DAYS
  const count = workers ? countWorkers(workers) : 0
  const leaving = factory.leaving + (count * getQuitRate(factory)) / DAYS_PER_YEAR
  const gone = Math.floor(leaving)
  return {
    ...company,
    workers: workers && gone > 0 ? loseWorkers(workers, gone) : workers,
    factory: { ...factory, cleanliness, mood, leaving: leaving - gone },
  }
}

/** The company once a decision of today has done all its good and harm, to compare options. */
export function settleConditions(company: CompanyState): CompanyState {
  if (!company.factory) return company
  const clean = { ...company.factory, cleanliness: getCleanlinessTarget(company.factory) }
  return { ...company, factory: { ...clean, mood: getMoodTarget(company, clean) } }
}
