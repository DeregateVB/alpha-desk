import { CONTRIBUTIONS } from '../data/contributions'
import type { Contribution, ContributionKind, GameState, InfluenceLink } from '../types/game'

/**
 * Who had a part in what somebody else did. The stage where it happens works out a
 * `Contribution` from the numbers it used anyway, keeps it with the thing that happened,
 * and calls `noteContribution` for the running total. Nothing here changes the game.
 */

/** It would have gone another way without the helper. */
const isDecisive = ({ effect }: Pick<Contribution, 'effect'>): boolean =>
  effect === 'found' || effect === 'convinced'

/** Adds it to what the helper has done for this person so far. One entry per pair, so it never grows with time. */
export function noteContribution(state: GameState, toId: string, part: Contribution): GameState {
  const isSame = (link: InfluenceLink) =>
    link.kind === part.kind && link.fromId === part.personId && link.toId === toId
  const before = state.influence.find(isSame)
  const link: InfluenceLink = {
    kind: part.kind,
    fromId: part.personId,
    toId,
    times: (before?.times ?? 0) + 1,
    decisive: (before?.decisive ?? 0) + (isDecisive(part) ? 1 : 0),
    money: (before?.money ?? 0) + (part.money ?? 0),
  }
  return { ...state, influence: [...state.influence.filter((other) => other !== before), link] }
}

/** For people who leave. */
export const forgetInfluence = (state: GameState, personId: string): GameState => ({
  ...state,
  influence: state.influence.filter(({ fromId, toId }) => fromId !== personId && toId !== personId),
})

export interface ContributionView {
  key: string
  /** First name of the helper. */
  helper: string
  /** What their help did. Null if there is only their part to tell. */
  effect: string | null
  /** Turned out another way because of them. */
  isDecisive: boolean
  /** Their part in the result. Null while there is none. */
  money: number | null
}

const getFirstName = (name: string): string => name.split(' ')[0] ?? name

/** Leaves out help that there is nothing to tell about. */
export const viewContributions = (
  parts: readonly Contribution[],
  toName: string,
): ContributionView[] =>
  parts.flatMap((part) => {
    const helper = getFirstName(part.personName)
    const describe = part.effect && CONTRIBUTIONS[part.kind].effects[part.effect]
    const effect = describe?.(helper, getFirstName(toName)) ?? null
    if (effect === null && part.money === null) return []
    return [{ key: part.kind, helper, effect, isDecisive: isDecisive(part), money: part.money }]
  })

export interface TeamworkView {
  key: string
  /** The person on the other side. */
  name: string
  /** They were helped. Otherwise they are the helper. */
  isHelped: boolean
  /** What the help was for. */
  verb: string
  times: number
  decisive: number
  money: number
}

/** Everyone that a person helped or got help from, with what came of it. */
export function getTeamwork(state: GameState, personId: string): TeamworkView[] {
  const order = Object.keys(CONTRIBUTIONS) as ContributionKind[]
  return state.influence
    .flatMap((link): TeamworkView[] => {
      if (link.fromId !== personId && link.toId !== personId) return []
      const isHelped = link.fromId === personId
      const other = state.staff.find(({ id }) => id === (isHelped ? link.toId : link.fromId))
      if (!other) return []
      const { kind, times, decisive, money } = link
      const { verb } = CONTRIBUTIONS[kind]
      return [{ key: `${kind}:${other.id}`, name: other.name, isHelped, verb, times, decisive, money }]
    })
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name) ||
        order.findIndex((kind) => a.key.startsWith(`${kind}:`)) -
          order.findIndex((kind) => b.key.startsWith(`${kind}:`)),
    )
}
