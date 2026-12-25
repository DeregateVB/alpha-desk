import type { Destination, TabDefinition, TabId, WorldId } from '../data/tabs'
import { ARCHETYPES_BY_ID } from '../data/staff'
import type { GameState } from '../types/game'
import { getMainStaff } from './accounts'
import { getMainCompany } from './factory'
import { getSeats } from './keyPeople'
import { getAssetLabel, getMarket } from './listings'
import { getJobSeekers } from './recruits'
import { getSubsidiaries } from './subsidiaries'
import { getWaiting, type Waiting } from './tabNotes'
import { getPageLabel, getPages, getTabs, getWorlds, isInWorld, isPlaceThere } from './worlds'

/** The search for everything in the game, and the list of all places. Only reads. */

export interface Found {
  key: string
  title: string
  /** What or who it is, in a few words. */
  note: string
  place: Destination
  /** Who or what to pick there. */
  picked?: string
  /** Shows the page of this company instead of a place. */
  companyId?: string
}

interface Entry extends Omit<Found, 'key'> {
  /** What else the player may type for it. */
  words?: string
}

interface Source {
  id: string
  /** The heading above its results. */
  label: string
  read: (state: GameState, world: WorldId) => readonly Entry[]
}

const getTitle = (archetypeId: string): string => ARCHETYPES_BY_ID.get(archetypeId)?.name ?? ''

/** What can be found, in the order of the screen. Something new to find is one more entry. */
const SOURCES: readonly Source[] = [
  { id: 'places', label: 'Places in the game', read: (state) => getWorlds().flatMap(({ id }) => listPages(state, id)) },
  {
    id: 'staff',
    label: 'Your people',
    read: (state) => {
      const main = new Set(getMainStaff(state.staff).map(({ id }) => id))
      return state.staff.map(({ id, name, archetypeId }): Entry => ({
        title: name,
        note: getTitle(archetypeId),
        place: { tab: 'staff', page: main.has(id) ? 'team' : 'teams' },
        picked: id,
      }))
    },
  },
  {
    id: 'teams',
    label: 'Your teams',
    read: ({ accounts, teams, staff }) => teams.list.map(({ accountId, chiefId }): Entry => {
      const chief = staff.find(({ id }) => id === chiefId)?.name
      return {
        title: accounts[accountId]?.name ?? 'Extra team',
        note: chief ? `${chief} leads it` : 'Has no chief',
        place: { tab: 'staff', page: 'teams' },
      }
    }),
  },
  {
    id: 'seekers',
    label: 'Looking for a job',
    read: (state) => getJobSeekers(state).map(({ person }): Entry => ({
      title: person.name,
      note: getTitle(person.archetypeId),
      place: { tab: 'staff', page: 'hire' },
      picked: person.id,
    })),
  },
  {
    id: 'clients',
    label: 'Clients',
    read: ({ clients: { jobs, offers, known }, staff }) => [
      ...jobs.map(({ id, name, staffId }): Entry => ({
        title: name,
        note: `${staff.find((member) => member.id === staffId)?.name ?? 'Somebody'} works for them`,
        place: { tab: 'firm', page: 'clients' },
        picked: `client-${id}`,
      })),
      ...offers.map(({ id, name }): Entry => ({
        title: name,
        note: 'Waits for an answer',
        place: { tab: 'firm', page: 'clients' },
        picked: `client-${id}`,
      })),
      ...known
        .filter(({ id }) => ![...jobs, ...offers].some(({ knownId }) => knownId === id))
        .map(({ id, name }): Entry => ({
          title: name,
          note: 'Has been your client before',
          place: { tab: 'firm', page: 'clients' },
          picked: `known-${id}`,
        })),
    ],
  },
  {
    id: 'factory',
    label: 'Your factory',
    read: (state) => {
      const factory = getMainCompany(state)?.factory
      return factory
        ? getSeats(factory).map(({ slot, siteId, person }): Entry => ({
            title: person.name,
            note: 'Works for your company',
            place: { tab: 'team', page: 'people' },
            picked: `${siteId ?? 'all'}/${slot}`,
          }))
        : []
    },
  },
  {
    id: 'subsidiaries',
    label: 'Your subsidiaries',
    read: (state) => getSubsidiaries(state).map(({ id }): Entry => ({
      title: getAssetLabel(state, id).name,
      note: 'Belongs to your company',
      place: { tab: 'subsidiaries', page: 'own' },
      picked: id,
    })),
  },
  {
    id: 'assets',
    label: 'Stocks, funds and companies',
    // The market belongs to the trading firm, and the pages of companies to nobody.
    read: (state, world) => getMarket(state).assets.map((def): Entry => {
      const ceo = state.companies[def.id]?.management?.ceo.name
      return {
        title: def.name,
        note: `${def.ticker}, ${def.sector}${ceo ? `, run by ${ceo}` : ''}`,
        words: def.kind === 'etf' ? 'fund' : 'stock',
        ...(isInWorld('market', world) || def.kind === 'etf'
          ? { place: { tab: 'market', page: 'assets' }, picked: def.id }
          : { place: { tab: 'companies' }, companyId: def.id }),
      }
    }),
  },
]

export interface FoundGroup {
  id: string
  label: string
  found: Found[]
  /** How many more there are. */
  more: number
}

const getWords = (search: string): string[] => search.toLowerCase().split(/\s+/).filter(Boolean)

/** 0: starts with it. 1: a word of the title does. 2: in the title. 3: elsewhere. Null: not there. */
function rate({ title, note, words = '' }: Entry, wanted: readonly string[]): number | null {
  const name = title.toLowerCase()
  const all = `${name} ${note} ${words}`.toLowerCase()
  if (!wanted.every((word) => all.includes(word))) return null
  const [first = ''] = wanted
  if (name.startsWith(first)) return 0
  if (name.includes(` ${first}`)) return 1
  return wanted.every((word) => name.includes(word)) ? 2 : 3
}

/** Everything with every word of the search, the closest first, and only what the player can open now. */
export function findInGame(state: GameState, world: WorldId, search: string, limit: number): FoundGroup[] {
  const wanted = getWords(search)
  if (wanted.length === 0) return []
  return SOURCES.flatMap(({ id, label, read }) => {
    const rated = read(state, world).flatMap((entry) => {
      const rank = rate(entry, wanted)
      return rank !== null && isReachable(state, entry.place) ? [{ entry, rank }] : []
    })
    if (rated.length === 0) return []
    const found = rated
      .sort((a, b) => a.rank - b.rank)
      .slice(0, limit)
      .map(({ entry: { words: _, ...entry } }, i) => ({ ...entry, key: `${id}-${i}` }))
    return [{ id, label, found, more: rated.length - found.length }]
  })
}

const isReachable = (state: GameState, place: Destination): boolean =>
  getWorlds().some(({ id }) => isPlaceThere(state, id, place))

export interface PlaceView extends Waiting {
  place: Destination
  label: string
  about: string
}

export interface TabView extends PlaceView {
  tab: TabId
  pages: PlaceView[]
}

/** Every tab of a world that is there now, with its subtabs and what waits in them. */
export const listPlaces = (state: GameState, world: WorldId): TabView[] =>
  getTabs(world, state).map(({ id, label, about }: TabDefinition & { id: TabId }) => ({
    tab: id,
    place: { tab: id } as Destination,
    label,
    about,
    ...getWaiting(state, id),
    pages: getPages(id, world, state).map((page) => ({
      place: { tab: id, page: page.id } as Destination,
      label: page.label,
      about: page.about,
      ...getWaiting(state, id, page.id),
    })),
  }))

/** Each place as one entry. What several worlds share shows up in the first of them only. */
const listPages = (state: GameState, world: WorldId): Entry[] =>
  listPlaces(state, world)
    .filter(({ tab }) => getWorlds().find(({ id }) => isInWorld(tab, id))?.id === world)
    .flatMap(({ place, about, label, pages }) =>
      pages.length > 0
        ? pages.map((page): Entry => ({ title: getPageLabel(page.place), note: page.about, words: about, place: page.place }))
        : [{ title: label, note: about, place }])
