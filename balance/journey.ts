import { DAYS_PER_YEAR, TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { SWITCHED_OFF } from '../src/data/features'
import { getAccount } from '../src/engine/accounts'
import { updateBrands } from '../src/engine/brandStage'
import { getResults } from '../src/engine/company'
import { runDepartments } from '../src/engine/departmentStage'
import { countLines, getMainCompany } from '../src/engine/factory'
import { runFactories } from '../src/engine/factoryStage'
import { getHandledLines } from '../src/engine/handledLines'
import { growCompanies } from '../src/engine/growth'
import { getModifiers } from '../src/engine/modifiers'
import { runRegions } from '../src/engine/regionStage'
import { runStartup } from '../src/engine/startupStage'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState } from '../src/types/game'
import { dollars } from './format'
import { looksIn } from './players'
import { companyPace } from './scenarios/companyPace'

/**
 * How long the game carries. Peter's picture: it runs six to eight hours a day beside other
 * things, with a few active phases, and is fun for months. So this plays the player's company
 * for a hundred hours and more, with someone who looks in now and then.
 *
 * It runs only the stages of the company itself, once a day, without markets and other
 * companies. That takes minutes instead of days. Exact questions need a scenario.
 */

/** What a player should have reached after so many hours that the game was open. A direction, not a rule. */
export const CHAPTERS = [
  { hours: 1, company: 'out of the garage and into the first hall', firm: 'the first people, and the first office in sight' },
  { hours: 45, company: 'a real plant with a good team', firm: 'a small team who know their job, and some millions' },
  { hours: 125, company: 'going public', firm: 'a full trading floor and a fund' },
  { hours: 500, company: 'regions with leaders of their own', firm: 'masters at every desk' },
] as const

export const DAYS_PER_HOUR = 3_600
export const REPORT_HOURS = [1, 2, 3, 5, 8, 12, 20, 30, 45, 60, 80, 100, 125, 150, 200, 300, 500]
/** Looks in for a minute, every half hour. */
export const LOOKS_EVERY = DAYS_PER_HOUR / 2
export const LOOKS_FOR = 60

const STAGES = [growCompanies, runDepartments, updateBrands, runFactories, runStartup, runRegions]

export const COMPANY_JOURNEYS = companyPace.variants.map(({ id }) => id)

function describe(state: GameState): string[] {
  const main = getMainCompany(state)
  if (!main) return ['garage', '', '', '', '']
  const { company, factory, id } = main
  const handled = factory.sites.reduce((sum, site) => sum + getHandledLines(factory, site), 0)
  return [
    String(countLines(factory)),
    String(Math.round(handled)),
    factory.sites.map(({ team }) => team.manager?.level ?? 'none').join(', '),
    dollars(getResults(state, company).profitAnnual),
    dollars(getAccount(state, id)?.cash ?? 0),
  ]
}

/** Plays one industry and returns a Markdown table. */
export function playCompanyJourney({ id, hours, off }: { id: string; hours: number; off?: readonly string[] }): string {
  const variant = companyPace.variants.find((entry) => entry.id === id)
  if (!variant?.player) throw new Error(`Unknown industry: ${id}`)
  setSwitchedOff([...SWITCHED_OFF, ...(off ?? [])])
  const player = looksIn(variant.player, LOOKS_EVERY, LOOKS_FOR)
  let state: GameState = { ...variant.create(1), companies: {} }
  const rows: string[][] = []
  /** Since the last time that a line or a site was new. */
  let [things, quiet, longest] = [0, 0, 0]
  let before = ''
  for (let day = 1; day <= hours * DAYS_PER_HOUR; day++) {
    state = player(state)
    state = { ...state, tick: state.tick + TICKS_PER_DAY }
    const mods = getModifiers(state)
    for (const stage of STAGES) state = stage(state, TICK_DT, mods)
    const now = JSON.stringify(getMainCompany(state)?.factory.sites.map(({ lines, area }) => [lines, area]))
    quiet = now === before ? quiet + 1 : 0
    if (now !== before) things += 1
    before = now
    longest = Math.max(longest, quiet)
    if (!REPORT_HOURS.includes(day / DAYS_PER_HOUR)) continue
    rows.push([`${day / DAYS_PER_HOUR}`, ...describe(state), String(things), `${Math.round(longest / 60)} min`])
    ;[things, longest] = [0, 0]
  }
  const head = ['Hours', 'Lines', 'Run well', 'Levels of managers', `Profit per ${DAYS_PER_YEAR} s`, 'Cash', 'New lines or halls', 'Longest wait for one']
  const table = [head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`)
  return [`## ${variant.label}`, '', ...table, ''].join('\n')
}
