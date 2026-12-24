import type { WorldId } from '../data/tabs'
import { addGoal, removeGoal } from '../engine/actions'
import { getSavings, isSameGoal, readGoal, type GoalKindId } from '../engine/savings'
import { getSavingsAccount } from '../engine/savingsView'
import { gameStore } from '../engine/store'
import { useGame } from '../hooks/useGame'
import type { GoalArg } from '../types/game'
import { topicHint } from './hints'

interface Props {
  world: WorldId
  kind: GoalKindId
  args: readonly GoalArg[]
  /** What it is, for screen readers. */
  label: string
  /** What the button says before and after, where two stand next to each other. */
  texts?: readonly [off: string, on: string]
}

/** Puts something on the savings list, or takes it off again. Goes next to a button that buys. */
export function SaveFor({ world, kind, args, label, texts = ['Save for this', 'On your savings list'] }: Props) {
  const { state } = useGame()
  const accountId = getSavingsAccount(state, world)
  const wanted = { kind, args }
  if (!accountId || !readGoal(state, accountId, wanted)) return null
  const saved = getSavings(state, accountId).goals.find((goal) => isSameGoal(goal, wanted))
  return (
    <button
      type="button"
      {...topicHint('savings')}
      aria-pressed={saved !== undefined}
      aria-label={`Save for ${label}`}
      onClick={() =>
        gameStore.dispatch((s) => (saved ? removeGoal(s, accountId, saved.id) : addGoal(s, accountId, kind, args)))
      }
      className={`px-1 py-1.5 text-xs whitespace-nowrap underline underline-offset-2 ${saved ? 'text-amber' : 'text-muted hover:text-text'}`}
    >
      {texts[saved ? 1 : 0]}
    </button>
  )
}
