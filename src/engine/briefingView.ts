import {
  BRIEFING_HIGHLIGHTS,
  NEWS_LENGTH,
  TICKS_PER_DAY,
} from '../data/config'
import { isOnTrial } from './trial'
import type { WorldId } from '../data/tabs'
import { REGIMES_BY_ID } from '../data/regimes'
import type { GameState, JournalEntry, JournalKind, StaffMember } from '../types/game'
import { FIGURES, getEarned, type BriefingFigure } from './briefing'
import { getMainCompany } from './factory'
import { getKeyPeople } from './keyPeople'
import { getReportTone } from './investors'
import { getAssetLabel, getMarket } from './listings'
import { getStoryTone, type NewsTone } from './news'
import { getEventDefinition } from './events'

/** What the briefing says about one world. Only reads. */

export interface BriefingView {
  days: number
  figures: { id: string; label: string; kind: BriefingFigure['kind']; value: number; change: number | null }[]
  /** Who made and who lost the most since the last briefing. */
  people: { id: string; name: string; earned: number }[]
  highlights: Highlight[]
}

export interface Highlight {
  key: string
  isOwnPeople?: true
  text: string
  tone: NewsTone
}

/** Null while there is nothing to show. */
export function getBriefingView(state: GameState, world: WorldId): BriefingView | null {
  if (!state.briefing.isOpen) return null
  return {
    days: Math.floor((state.tick - state.briefing.look.tick) / TICKS_PER_DAY),
    figures: getFigures(state, world),
    people: world === 'firm' ? getBestAndWorst(state) : [],
    highlights: getHighlights(state, world),
  }
}

function getFigures(state: GameState, world: WorldId): BriefingView['figures'] {
  const { figures } = state.briefing.look
  return Object.entries(FIGURES).flatMap(([id, { label, kind, world: owner, read }]): BriefingView['figures'] => {
    const value = read(state)
    const before = Object.hasOwn(figures, id) ? figures[id] : undefined
    if (value === null || owner !== world) return []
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
export function getEarners(state: GameState): { member: StaffMember; earned: number }[] {
  const { people } = state.briefing.look
  return state.staff
    .map((member) => {
      const before = Object.hasOwn(people, member.id) ? people[member.id] : 0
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

/** Whether an entry is about the player's company, or what the firm holds. Null is the whole market. */
function concernsPlayer(state: GameState, targetId: string | null, world: WorldId): boolean {
  if (targetId === null) return true
  if (world === 'company') return targetId === getMainCompany(state)?.id
  const { byId } = getMarket(state)
  return Object.entries(state.accounts.firm.holdings).some(
    ([id, { shares }]) => shares > 0 && (id === targetId || byId.get(id)?.sector === targetId),
  )
}

/** With the name of the company or sector in front, if it has one. */
const withTarget = (state: GameState, { targetId, label }: JournalEntry): string =>
  targetId === null ? label : `${getAssetLabel(state, targetId).name}: ${label}`

/** What came out about somebody is told where they work. Everyone else is a matter of the firm. */
const tellFoundOut =
  (tone: NewsTone) =>
  ({ subjectId, label }: JournalEntry, state: GameState, world: WorldId): Omit<Highlight, 'key'> | null => {
    const main = getMainCompany(state)
    const home = main && getKeyPeople(main.factory).some(({ id }) => id === subjectId) ? 'company' : 'firm'
    return home === world ? { text: `You found out about ${label}`, tone } : null
  }

/**
 * Which moments are worth telling, the most important first, and how each reads. What
 * the player did is left out. Null: this one does not concern the player.
 */
const HIGHLIGHT_KINDS: readonly {
  kind: JournalKind
  /** Only the newest one still matters. */
  onlyLast?: true
  /** It happened to somebody who works for the player, and is told apart from the market. */
  isOwnPeople?: true
  /** Missing: it can matter in every world. */
  world?: WorldId
  read: (entry: JournalEntry, state: GameState, world: WorldId) => Omit<Highlight, 'key'> | null
}[] = [
  { kind: 'afk', onlyLast: true, read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'subsidiaryClosed', world: 'company', read: ({ label }) => ({ text: label, tone: 'down' }) },
  { kind: 'fundClosed', world: 'firm', read: ({ label }) => ({ text: label, tone: 'down' }) },
  { kind: 'stakeLost', world: 'firm', read: ({ label }) => ({ text: label, tone: 'down' }) },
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
    world: 'firm',
    read: ({ subjectId, label }, { recruits }) =>
      recruits.pool.some(({ person }) => person.id === subjectId) ? { text: label, tone: 'up' } : null,
  },
  {
    kind: 'trialOver',
    isOwnPeople: true,
    world: 'firm',
    read: ({ subjectId, label }, state) => (isOnTrial(state, subjectId) ? { text: label, tone: 'up' } : null),
  },
  { kind: 'gemShown', isOwnPeople: true, read: tellFoundOut('up') },
  { kind: 'talentShown', isOwnPeople: true, read: tellFoundOut('up') },
  { kind: 'talentFound', isOwnPeople: true, world: 'company', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'titleEarned', world: 'firm', read: ({ label }) => ({ text: `A title was earned. ${label}`, tone: 'up' }) },
  { kind: 'bookFound', world: 'firm', read: ({ label }) => ({ text: `A book turned up. ${label}`, tone: 'up' }) },
  { kind: 'flawShown', isOwnPeople: true, read: tellFoundOut('down') },
  { kind: 'stageReached', world: 'firm', read: ({ label }) => ({ text: `Your firm is now a ${label.toLowerCase()}`, tone: 'up' }) },
  { kind: 'clientLeft', world: 'firm', read: ({ label }) => ({ text: `A client was not happy: ${label}`, tone: 'down' }) },
  { kind: 'clientThanked', world: 'firm', read: ({ label }) => ({ text: `A client said thank you, because others lost more: ${label}`, tone: 'up' }) },
  { kind: 'clientFriend', world: 'firm', read: ({ label }) => ({ text: `${label} is now a friend of the house`, tone: 'up' }) },
  { kind: 'clientGone', world: 'firm', read: ({ label }) => ({ text: `${label} has found somebody else for their money`, tone: 'down' }) },
  { kind: 'teamOffer', isOwnPeople: true, world: 'firm', read: ({ label }) => ({ text: label, tone: 'down' }) },
  { kind: 'teamStar', isOwnPeople: true, world: 'firm', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'teamChief', isOwnPeople: true, world: 'firm', read: ({ label }) => ({ text: label, tone: 'mixed' }) },
  { kind: 'teamRank', onlyLast: true, world: 'firm', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'machinesDown', world: 'firm', read: ({ label }) => ({ text: label, tone: 'down' }) },
  { kind: 'dealListed', world: 'firm', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'gemListed', world: 'firm', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'gemBought', world: 'firm', read: ({ label }) => ({ text: label, tone: 'mixed' }) },
  { kind: 'gemSold', world: 'firm', read: ({ label }) => ({ text: label, tone: 'mixed' }) },
  { kind: 'clientPaid', world: 'firm', read: ({ label }) => ({ text: `A client paid: ${label}`, tone: 'up' }) },
  { kind: 'milestone', world: 'firm', read: ({ label }) => ({ text: `Milestone: ${label}`, tone: 'up' }) },
  { kind: 'startupMoved', world: 'company', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'permitGranted', world: 'company', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'siteBuilt', world: 'company', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'leaderHired', world: 'company', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'savedFor', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'leaderBuilt', world: 'company', read: ({ label }) => ({ text: label, tone: 'up' }) },
  { kind: 'burnedOut', isOwnPeople: true, world: 'firm', read: ({ label }) => ({ text: `${label} burned out`, tone: 'down' }) },
  {
    kind: 'eventStarted',
    read: (entry, state, world) =>
      concernsPlayer(state, entry.targetId, world)
        ? {
            text: withTarget(state, entry),
            tone: getStoryTone(getEventDefinition(entry.subjectId)),
          }
        : null,
  },
  {
    kind: 'report',
    read: (entry, state, world) =>
      concernsPlayer(state, entry.targetId, world)
        ? { text: withTarget(state, entry), tone: getReportTone(entry.subjectId) }
        : null,
  },
  { kind: 'rivalHired', world: 'firm', read: ({ label }) => ({ text: label, tone: 'mixed' }) },
  { kind: 'rivalStar', world: 'firm', read: ({ label }) => ({ text: label, tone: 'mixed' }) },
  { kind: 'rivalClosed', world: 'firm', read: ({ label }) => ({ text: label, tone: 'mixed' }) },
  { kind: 'rivalOpened', world: 'firm', read: ({ label }) => ({ text: label, tone: 'mixed' }) },
  { kind: 'goalReached', isOwnPeople: true, world: 'firm', read: ({ label }) => ({ text: `A goal in life reached. ${label}`, tone: 'up' }) },
  { kind: 'goalMissed', isOwnPeople: true, world: 'firm', read: ({ label }) => ({ text: `Gave up a goal. ${label}`, tone: 'down' }) },
  { kind: 'courseDone', isOwnPeople: true, world: 'firm', read: ({ label }) => ({ text: `Course finished. ${label}`, tone: 'up' }) },
  { kind: 'lineFound', isOwnPeople: true, world: 'firm', read: ({ label }) => ({ text: `New skill line. ${label}`, tone: 'up' }) },
  { kind: 'goalSet', isOwnPeople: true, world: 'firm', read: ({ label }) => ({ text: `A new goal in life. ${label}`, tone: 'mixed' }) },
  {
    kind: 'levelUp',
    isOwnPeople: true,
    world: 'firm',
    read: ({ subjectId, label }, state) => {
      const member = state.staff.find(({ id }) => id === subjectId)
      return member ? { text: `${label} is now level ${member.level}`, tone: 'up' } : null
    },
  },
]

/** Own people and the market each have their own room, so that neither crowds out the other. */
function getHighlights(state: GameState, world: WorldId): Highlight[] {
  const entries = getNewEntries(state)
  const found = new Map<string, Highlight>()
  const taken = { own: 0, rest: 0 }
  const add = (highlight: Highlight) => {
    const group = highlight.isOwnPeople ? 'own' : 'rest'
    if (found.has(highlight.key) || taken[group] >= BRIEFING_HIGHLIGHTS) return
    taken[group]++
    found.set(highlight.key, highlight)
  }
  if (world === 'firm') {
    for (const { tick, ...memory } of getMemoryNotes(state)) {
      if (tick > state.briefing.look.tick) add({ ...memory, isOwnPeople: true })
    }
  }
  for (const { kind, read, onlyLast, isOwnPeople, world: owner = world } of HIGHLIGHT_KINDS) {
    if (owner !== world) continue
    for (const entry of entries) {
      if (entry.kind !== kind) continue
      const highlight = read(entry, state, world)
      // The same again, such as a second level of one person, is told once.
      const key = onlyLast ? kind : `${kind}-${entry.subjectId}-${entry.targetId}`
      if (highlight) add({ key, ...highlight, ...(isOwnPeople && { isOwnPeople }) })
    }
  }
  return [...found.values()]
}

// Own people ------------------------------------------------------------------

/** The big wins and losses that traders still remember, the newest first. */
function getMemoryNotes(state: GameState): (Highlight & { tick: number })[] {
  const { byId } = getMarket(state)
  return state.staff
    .flatMap((member) =>
      (state.memories[member.id] ?? []).flatMap(({ assetId, gain, tick }) => {
        const name = byId.get(assetId)?.name
        if (!name) return []
        const text = `${member.name} ${gain > 0 ? 'made' : 'lost'} ${Math.round(Math.abs(gain) * 100)}% with ${name} and will remember it`
        return [{ key: `memory-${member.id}-${assetId}`, text, tone: gain > 0 ? ('up' as const) : ('down' as const), tick }]
      }),
    )
    .sort((a, b) => b.tick - a.tick)
}

export interface PeopleNote extends Highlight {
  /** The key of the same entry in the market's past news, if it is told there too. */
  newsKey: string | null
  daysAgo: number
}

/** What happened to the player's own people lately, newest first. */
export function getPeopleNews(state: GameState): PeopleNote[] {
  const told = new Set<string>()
  const notes = state.journal.flatMap((entry) => {
    const kind = HIGHLIGHT_KINDS.find((k) => k.kind === entry.kind)
    if (!kind?.isOwnPeople || (kind.world && kind.world !== 'firm')) return []
    const highlight = kind.read(entry, state, 'firm')
    // Only the newest level of a person is news.
    const once = entry.kind === 'levelUp' ? `levelUp-${entry.subjectId}` : null
    if (!highlight || (once && told.has(once))) return []
    if (once) told.add(once)
    const key = `${entry.kind}-${entry.subjectId}-${entry.targetId}-${entry.tick}`
    return [{ ...highlight, key, newsKey: key, tick: entry.tick }]
  })
  return [...notes, ...getMemoryNotes(state).map((note) => ({ ...note, newsKey: null }))]
    .sort((a, b) => b.tick - a.tick)
    .slice(0, NEWS_LENGTH)
    .map(({ tick, ...note }) => ({ ...note, daysAgo: Math.floor((state.tick - tick) / TICKS_PER_DAY) }))
}
