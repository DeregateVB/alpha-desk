import { ASK_OVER_PRICE, ASK_OVER_PULL, MAX_SKILL, RIVAL_BOND } from '../data/config'
import type { GameState, Rival, StaffMember } from '../types/game'
import { getFounderSkill, getHunterPrice, getRivalWorth } from './rivals'
import { getFirmWorth } from './worth'

/** What speaks for and against it when the player asks somebody of a rival to come over. */

export const getAskPrice = (member: StaffMember): number => getHunterPrice(member) * ASK_OVER_PRICE

/** Reasons to stay or to go, as parts of one sum. Above 0 it is worth it to them. */
const REASONS: readonly { read: (state: GameState, rival: Rival, member: StaffMember) => number; stay: string; go: string }[] = [
  { read: () => ASK_OVER_PULL.habit, stay: 'Used to the place', go: '' },
  // A larger firm looks like the better place, and a smaller one like a risk.
  {
    read: (state, rival) => {
      const larger = Math.log10(Math.max(1, getFirmWorth(state)) / Math.max(1, getRivalWorth(state, rival.firm)))
      return Math.min(ASK_OVER_PULL.mostSize, ASK_OVER_PULL.size * larger)
    },
    stay: 'Your firm is smaller',
    go: 'Your firm is larger',
  },
  {
    read: (state, rival) => RIVAL_BOND.founder * (0.5 - getFounderSkill(state, rival) / MAX_SKILL),
    stay: 'The founder leads well',
    go: 'The founder does not lead well',
  },
  { read: (_state, _rival, { morale }) => RIVAL_BOND.morale * (0.5 - morale), stay: 'Happy there', go: 'Unhappy there' },
  { read: (_state, { ties }, { id }) => (ties[id] === 'turnedDown' ? ASK_OVER_PULL.pride : 0), stay: 'You did not want them before', go: '' },
]

export const getAskValue = (state: GameState, rival: Rival, member: StaffMember): number =>
  REASONS.reduce<number>((sum, { read }) => sum + read(state, rival, member), 0)

/** What the player can see before asking. */
export const getAskReasons = (state: GameState, rival: Rival, member: StaffMember): { label: string; isFor: boolean }[] =>
  REASONS.flatMap(({ read, stay, go }) => {
    const value = read(state, rival, member)
    return Math.abs(value) < 0.03 ? [] : [{ label: value > 0 ? go : stay, isFor: value > 0 }]
  })

/** The strongest reason against it, in their words. */
export function getWhyStay(state: GameState, rival: Rival, member: StaffMember): string {
  const [first] = REASONS.map(({ read, stay }) => ({ stay, value: read(state, rival, member) })).sort((a, b) => a.value - b.value)
  return first && first.value < 0 ? first.stay : 'I am fine where I am'
}
