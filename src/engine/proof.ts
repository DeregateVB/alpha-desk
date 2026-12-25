import { PROOF_SAME_DAYS, TICKS_PER_DAY } from '../data/config'
import { PROOFS } from '../data/proof'
import type { GameState, Perk, ProofCount, ProofId, StaffMember } from '../types/game'
import { asKnown } from './insight'
import { getAssetLabel } from './listings'
import type { LeaningId } from './decision'
import { getPerks } from './person'

/**
 * What the perks of a person did in real decisions. The desk lets a trader decide once more
 * with the same luck but without one perk, and this file keeps what would have gone another
 * way. Nothing here changes the game.
 */

/** What someone decided to do, as far as it matters here. */
export interface Outcome {
  assetId: string
  action: 'buy' | 'sell'
  /** What fooled them, if they would not have wanted it otherwise. */
  trap: 'hype' | 'rumour' | null
}

/** Perks that change what someone falls for or is drawn to. The type of a person is no perk that they could be without. */
export const getDecidingPerks = (person: Pick<StaffMember, 'traits' | 'perks'>): Perk[] =>
  getPerks({ traits: person.traits, perks: person.perks }).filter(
    ({ modifiers, leanings }) => modifiers.temptationMult !== undefined || leanings !== undefined,
  )

export const withoutPerk = <T extends Pick<StaffMember, 'traits' | 'perks'>>(person: T, perkId: string): T => ({
  ...person,
  traits: person.traits?.filter((id) => id !== perkId),
  perks: person.perks.filter((id) => id !== perkId),
})

/** Whether the perk is about when to sell, or about what to buy. */
const HOLDING: readonly LeaningId[] = ['hold', 'comeback', 'run']
const isAboutSelling = ({ leanings = {} }: Perk): boolean => HOLDING.some((id) => leanings[id])
const isTaste = ({ leanings = {} }: Perk): boolean => (Object.keys(leanings) as LeaningId[]).some((id) => !HOLDING.includes(id))

/** What the perk kept them from, or null. `without` is what they would have done. */
export function findAvoided(perk: Perk, real: Outcome | null, without: Outcome | null): ProofId | null {
  if (!without || isSame(real, without)) return null
  if (without.trap === 'rumour') return 'rumourAvoided'
  if (without.trap === 'hype') return without.action === 'buy' ? 'hypeAvoided' : 'panicAvoided'
  // Selling something else instead is not holding on.
  return isAboutSelling(perk) && without.action === 'sell' && real?.action !== 'sell' ? 'saleAvoided' : null
}

/** What the perk made them do, or null. */
export function findCaused(perk: Perk, real: Outcome, without: Outcome | null): ProofId | null {
  if (isSame(real, without)) return null
  if (real.trap === 'rumour') return 'rumourBelieved'
  if (real.trap === 'hype') return real.action === 'buy' ? 'hypeFollowed' : 'panicked'
  if (real.action === 'buy') return isTaste(perk) ? 'tasteFollowed' : null
  return isAboutSelling(perk) && without?.action !== 'sell' ? 'soldEarly' : null
}

const isSame = (a: Outcome | null, b: Outcome | null): boolean =>
  a?.assetId === b?.assetId && a?.action === b?.action

/** The same story about an asset counts once, however often they look at it. */
export function noteProof(state: GameState, personId: string, perkId: string, id: ProofId, assetId: string): GameState {
  const ofPerson = state.proof[personId]
  const ofPerk = ofPerson?.[perkId]
  const before = ofPerk?.[id] ?? { times: 0, recent: {} }
  const recent = Object.fromEntries(
    Object.entries(before.recent).filter(([, tick]) => state.tick - tick < PROOF_SAME_DAYS * TICKS_PER_DAY),
  )
  const count: ProofCount = {
    times: before.times + (recent[assetId] === undefined ? 1 : 0),
    recent: { ...recent, [assetId]: state.tick },
  }
  return {
    ...state,
    proof: { ...state.proof, [personId]: { ...ofPerson, [perkId]: { ...ofPerk, [id]: count } } },
  }
}

/** For people who leave. */
export function forgetProof(state: GameState, personId: string): GameState {
  const { [personId]: _gone, ...proof } = state.proof
  return { ...state, proof }
}

export interface ProofView {
  id: string
  name: string
  kind: Perk['kind']
  /** Empty while it has not changed a decision. */
  seen: { id: ProofId; text: string; isGood: boolean | null; ticker: string; daysAgo: number }[]
}

/** What each perk did that the player knows of. */
export function getProofView(state: GameState, member: StaffMember): ProofView[] {
  return getDecidingPerks(asKnown(state, member)).map(({ id: perkId, name, kind }) => {
    const found = state.proof[member.id]?.[perkId] ?? {}
    const seen = (Object.keys(PROOFS) as ProofId[]).flatMap((id) => {
      const count = found[id]
      const last = Object.entries(count?.recent ?? {}).sort(([, a], [, b]) => b - a)[0]
      if (!count || !last) return []
      const { tell, isGood } = PROOFS[id]
      const [assetId, tick] = last
      const daysAgo = (state.tick - tick) / TICKS_PER_DAY
      return [{ id, text: tell(count.times), isGood, ticker: getAssetLabel(state, assetId).ticker, daysAgo }]
    })
    return { id: perkId, name, kind, seen }
  })
}
