import { DAYS_PER_HOUR } from './journey'
import {
  buyGear, buyPictures, fillPosts, hirePeople, improveTeam, investSome, looksIn, moveOffice, openHedgeFund, payDebts,
  serveClients, takeCourses, tryPeople, withHabits,
} from './players'
import type { Player } from './types'

/**
 * Three people who play the trading firm. What is only good for one of them is a sign that
 * something is wrong: the game runs well alone, and tuning it well is clearly better.
 */

export interface TestPlayer {
  id: string
  name: string
  play: Player
}

const LOOKS_FOR = 60

/** Spends all there is on whoever is there, and never looks at people or gear again. */
const careless = withHabits(moveOffice(1), hirePeople(0.9), serveClients(0))

/** Sensible, but only now and then. */
const relaxed = withHabits(
  payDebts, moveOffice(0.8), hirePeople(0.25), improveTeam(10, 0.05), takeCourses(0.1), buyGear(0.1), fillPosts(5, 0.05),
  serveClients(1), openHedgeFund,
)

/** Uses everything that the firm offers, all the time. Peter plays like this. */
const minMaxer = withHabits(
  payDebts, moveOffice(0.8), hirePeople(0.25), improveTeam(3, 0.1), takeCourses(0.2), buyGear(0.2), fillPosts(4, 0.1),
  serveClients(1), tryPeople(15, 0.1), investSome(0.03, 20), buyPictures(0.2), openHedgeFund,
)

export const TEST_PLAYERS: readonly TestPlayer[] = [
  { id: 'careless', name: 'Careless', play: looksIn(careless, DAYS_PER_HOUR, LOOKS_FOR) },
  { id: 'relaxed', name: 'Relaxed', play: looksIn(relaxed, DAYS_PER_HOUR / 2, LOOKS_FOR) },
  { id: 'min-maxer', name: 'Min-maxer', play: looksIn(minMaxer, DAYS_PER_HOUR / 12, LOOKS_FOR) },
]

export function getTestPlayer(id: string): TestPlayer {
  const player = TEST_PLAYERS.find((entry) => entry.id === id)
  if (!player) throw new Error(`Unknown player: ${id}`)
  return player
}
