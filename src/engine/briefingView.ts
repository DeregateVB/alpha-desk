import {
  BRIEFING_DECISIONS,
  BRIEFING_HIGHLIGHTS,
  BRIEFING_LOSS_SHARE,
  BRIEFING_RESTED_LEVEL,
  TICKS_PER_DAY,
} from '../data/config'
import { REGIMES_BY_ID } from '../data/regimes'
import { canServe } from './clients'
import type { GameState, JournalEntry, JournalKind, StaffMember, TabId } from '../types/game'
import { FIGURES, getEarned, type BriefingFigure } from './briefing'
import { countLines, getMainCompany } from './factory'
import { getKeyPeople } from './keyPeople'
import { hasManager } from './plants'
import { getReportTone } from './investors'
import { getAssetLabel, getMarket } from './listings'
import { getStoryTone, type NewsTone } from './news'
import { getEventDefinition } from './events'
import { canLearn } from './skillTree'
import { getAccountWorth } from './worth'

/** What the briefing says. Only reads. */

export interface BriefingView {
  days: number
  figures: { id: string; label: string; kind: BriefingFigure['kind']; value: number; change: number | null }[]
  /** Who made and who lost the most since the last briefing. */
  people: { id: string; name: string; earned: number }[]
  highlights: Highlight[]
  decisions: BriefingDecision[]
}

export interface Highlight {
  key: string
  text: string
  tone: NewsTone
}

export interface BriefingDecision {
  id: string
  text: string
  /** Where the player can do something about it. */
  tab: TabId
}

/** Null while there is nothing to show. */
export function getBriefingView(state: GameState): BriefingView | null {
  if (!state.briefing.isOpen) return null
  return {
    days: Math.floor((state.tick - state.briefing.look.tick) / TICKS_PER_DAY),
    figures: getFigures(state),
    people: getBestAndWorst(state),
    highlights: getHighlights(state),
    decisions: getDecisions(state),
  }
}

function getFigures(state: GameState): BriefingView['figures'] {
  const { figures } = state.briefing.look
  return Object.entries(FIGURES).flatMap(([id, { label, kind, read }]): BriefingView['figures'] => {
    const value = read(state)
    const before = Object.hasOwn(figures, id) ? figures[id] : undefined
    if (value === null) return []
    if (kind !== 'growth') {
      return [{ id, label, kind, value, change: before === undefined ? null : value - before }]
    }
    return before ? [{ id, label, kind, value, change: value / before - 1 }] : []
  })
}

// People ----------------------------------------------------------------------

/** Journal entries since the last briefing, newest first. */
const getNewEntries = (state: GameState): JournalEntry[] =>
  state.journal.filter(({ tick }) => tick > state.briefing.look.tick)

/** What everyone earned since the last briefing, best first. */
function getEarners(state: GameState): { member: StaffMember; earned: number }[] {
  const { people } = state.briefing.look
  // Someone who left and came back starts again at zero.
  const hired = new Set(
    getNewEntries(state).flatMap(({ kind, subjectId }) => (kind === 'hired' ? [subjectId] : [])),
  )
  return state.staff
    .map((member) => {
      const before = Object.hasOwn(people, member.id) && !hired.has(member.id) ? people[member.id] : 0
      return { member, earned: getEarned(member) - (before ?? 0) }
    })
    .sort((a, b) => b.earned - a.earned)
}

function getBestAndWorst(state: GameState): BriefingView['people'] {
  const earners = getEarners(state)
  const best = earners.find(({ earned }) => earned > 0)
  const worst = earners.findLast(({ earned }) => earned < 0)
  return [best, worst].flatMap((entry) =>
    entry ? [{ id: entry.member.id, name: entry.member.name, earned: entry.earned }] : [],
  )
}

// What happened ---------------------------------------------------------------

/** Whether the firm holds what an entry is about. A target of null is the whole market. */
function concernsPlayer(state: GameState, targetId: string | null): boolean {
  if (targetId === null || targetId === getMainCompany(state)?.id) return true
  const { byId } = getMarket(state)
  return Object.entries(state.accounts.firm.holdings).some(
    ([id, { shares }]) => shares > 0 && (id === targetId || byId.get(id)?.sector === targetId),
  )
}

/** With the name of the company or sector in front, if it has one. */
const withTarget = (state: GameState, { targetId, label }: JournalEntry): string =>
  targetId === null ? label : `${getAssetLabel(state, targetId).name}: ${label}`

/**
 * Which moments are worth telling, the most important first, and how each reads. What
 * the player did is left out. Null: this one does not concern the player.
 */
const HIGHLIGHT_KINDS: readonly {
  kind: JournalKind
  /** Only the newest one still matters. */
  onlyLast?: true
  read: (entry: JournalEntry, state: GameState) => Omit<Highlight, 'key'> | null
}[] = [
  { kind: 'afk', onlyLast: true, read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'subsidiaryClosed', read: ({ label }) => ({ text: label, tone: 'down' }) },
  { kind: 'stakeLost', read: ({ label }) => ({ text: label, tone: 'down' }) },
  {
    kind: 'regimeStarted',
    onlyLast: true,
    read: ({ subjectId, label }) => ({
      text: `The market changed: ${label}`,
      tone: REGIMES_BY_ID.get(subjectId)?.tone ?? 'mixed',
    }),
  },
  {
    kind: 'starRecruit',
    read: ({ subjectId, label }, { recruits }) =>
      recruits.pool.some(({ person }) => person.id === subjectId) ? { text: label, tone: 'up' } : null,
  },
  { kind: 'talentShown', read: ({ label }) => ({ text: `You found out about ${label}`, tone: 'up' }) },
  { kind: 'flawShown', read: ({ label }) => ({ text: `You found out about ${label}`, tone: 'down' }) },
  { kind: 'stageReached', read: ({ label }) => ({ text: `Your firm is now a ${label.toLowerCase()}`, tone: 'up' }) },
  { kind: 'clientLeft', read: ({ label }) => ({ text: `A client was not happy: ${label}`, tone: 'down' }) },
  { kind: 'clientPaid', read: ({ label }) => ({ text: `A client paid: ${label}`, tone: 'up' }) },
  { kind: 'milestone', read: ({ label }) => ({ text: `Milestone: ${label}`, tone: 'up' }) },
  { kind: 'permitGranted', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'leaderHired', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'leaderBuilt', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'burnedOut', read: ({ label }) => ({ text: `${label} burned out`, tone: 'down' }) },
  {
    kind: 'eventStarted',
    read: (entry, state) =>
      concernsPlayer(state, entry.targetId)
        ? {
            text: withTarget(state, entry),
            tone: getStoryTone(getEventDefinition(entry.subjectId)),
          }
        : null,
  },
  {
    kind: 'report',
    read: (entry, state) =>
      concernsPlayer(state, entry.targetId)
        ? { text: withTarget(state, entry), tone: getReportTone(entry.subjectId) }
        : null,
  },
  { kind: 'lineFound', read: ({ label }) => ({ text: `New skill line. ${label}`, tone: 'up' }) },
  {
    kind: 'levelUp',
    read: ({ subjectId, label }, state) => {
      const member = state.staff.find(({ id }) => id === subjectId)
      return member ? { text: `${label} is now level ${member.level}`, tone: 'up' } : null
    },
  },
]

function getHighlights(state: GameState): Highlight[] {
  const entries = getNewEntries(state)
  const found = new Map<string, Highlight>()
  for (const { kind, read, onlyLast } of HIGHLIGHT_KINDS) {
    for (const entry of entries) {
      if (found.size >= BRIEFING_HIGHLIGHTS) return [...found.values()]
      if (entry.kind !== kind) continue
      const highlight = read(entry, state)
      // The same again, such as a second level of one person, is told once.
      const key = onlyLast ? kind : `${kind}-${entry.subjectId}-${entry.targetId}`
      if (highlight && !found.has(key)) found.set(key, { key, ...highlight })
    }
  }
  return [...found.values()]
}

// What needs the player -------------------------------------------------------

const listNames = (names: readonly string[]): string =>
  names.length > 2 ? `${names.length} people` : names.join(' and ')

/**
 * What may need the player, the most urgent first. Each says what to do, or null.
 * An entry goes away by itself once it is done. Append one for a new system.
 */
const DECISIONS: readonly {
  id: string
  tab: TabId
  read: (state: GameState) => string | null
}[] = [
  {
    id: 'unpaid',
    tab: 'market',
    read: ({ accounts }) =>
      accounts.firm.upkeep.unpaid > 0
        ? 'Your firm cannot pay its running costs. Sell something or spend less.'
        : null,
  },
  {
    id: 'finds',
    tab: 'gems',
    read: ({ scouting: { finds } }) => {
      if (finds.length === 0) return null
      return finds.length === 1
        ? 'An analyst found a small company. Invest in it or decline.'
        : `Analysts found ${finds.length} small companies. Invest in them or decline.`
    },
  },
  {
    id: 'clients',
    tab: 'firm',
    read: ({ clients, staff }) => {
      const count = clients.offers.length
      if (count === 0 || !staff.some(canServe)) return null
      return count === 1 ? 'A client waits for an answer.' : `${count} clients wait for an answer.`
    },
  },
  {
    id: 'site',
    tab: 'factory',
    read: (state) =>
      getMainCompany(state)?.factory.sites.some(({ status }) => status === 'permitted')
        ? 'You have a permit for a new site. Build it when you can pay for it.'
        : null,
  },
  {
    id: 'manager',
    tab: 'factory',
    read: (state) => {
      const main = getMainCompany(state)
      return main && !hasManager(main.factory) && countLines(main.factory) > 0
        ? 'Your factory has no manager, so nobody hires workers.'
        : null
    },
  },
  {
    id: 'losses',
    tab: 'staff',
    read: (state) => {
      const worst = getEarners(state).findLast(({ member }) => member.role === 'trader')
      if (!worst) return null
      const account = state.accounts[worst.member.accountId]
      const limit = account ? getAccountWorth(state, account) * BRIEFING_LOSS_SHARE : 0
      return worst.earned < -Math.max(0, limit)
        ? `${worst.member.name} lost money since your last briefing. Give them a smaller budget or replace them.`
        : null
    },
  },
  {
    id: 'rested',
    tab: 'staff',
    read: ({ staff }) => {
      const rested = staff.filter(
        ({ resting, burnout }) => resting && burnout <= BRIEFING_RESTED_LEVEL,
      )
      return rested.length > 0
        ? `${listNames(rested.map(({ name }) => name))} rested enough. Call them back to work.`
        : null
    },
  },
  {
    id: 'staff-skills',
    tab: 'staff',
    read: ({ staff }) => {
      const learners = staff.filter(canLearn)
      return learners.length > 0
        ? `${listNames(learners.map(({ name }) => name))} can learn a new skill.`
        : null
    },
  },
  {
    id: 'factory-skills',
    tab: 'factory',
    read: (state) => {
      const factory = getMainCompany(state)?.factory
      if (!factory) return null
      const learners = getKeyPeople(factory).filter(canLearn)
      return learners.length > 0
        ? `${listNames(learners.map(({ name }) => name))} can learn a new skill in your factory.`
        : null
    },
  },
]

const getDecisions = (state: GameState): BriefingDecision[] =>
  DECISIONS.flatMap(({ id, tab, read }) => {
    const text = read(state)
    return text ? [{ id, tab, text }] : []
  }).slice(0, BRIEFING_DECISIONS)
