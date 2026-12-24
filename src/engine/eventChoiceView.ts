import { TICKS_PER_DAY } from '../data/config'
import { findOption } from '../data/eventChoices'
import type { WorldId } from '../data/tabs'
import type { ChoiceEffects, GameState } from '../types/game'
import { getAccount } from './accounts'
import { getChoiceCost, getOpenQuestion, getPayer } from './eventChoiceStage'
import { getEventDefinition } from './events'
import { isFeatureOn } from './switches'

/** What the player sees of decisions during events. */

export interface EffectLine {
  text: string
  isGood: boolean
}

const toChange = (mult: number): string =>
  `${mult >= 1 ? '+' : '−'}${Math.round(Math.abs(mult - 1) * 100)}%`

/** Each effect in words. The first ones count while the event lasts, the others at once. */
const WHILE_IT_LASTS: { [K in keyof ChoiceEffects]?: (value: NonNullable<ChoiceEffects[K]>) => EffectLine[] } = {
  modifiers: ({ traderXpMult, burnoutRateMult, moraleOffset }) => [
    ...(traderXpMult ? [{ text: `Experience ${toChange(traderXpMult)}`, isGood: traderXpMult > 1 }] : []),
    ...(burnoutRateMult ? [{ text: `Burnout ${toChange(burnoutRateMult)}`, isGood: burnoutRateMult < 1 }] : []),
    ...(moraleOffset ? [{ text: `Morale ${toChange(1 + moraleOffset)}`, isGood: moraleOffset > 0 }] : []),
  ],
  priceShare: (share) => [{ text: `Profit on each sale ${toChange(1 + share)}`, isGood: share > 0 }],
}

const AT_ONCE: typeof WHILE_IT_LASTS = {
  recruitPicks: (picks) => [{ text: `The best of ${picks} people looks for a job at your firm`, isGood: true }],
  brandMult: (mult) => [{ text: `Your name ${toChange(mult)}`, isGood: mult > 1 }],
  demandMult: (mult) => [{ text: `Customers ${toChange(mult)}, for good`, isGood: mult > 1 }],
}

const describe = (effects: ChoiceEffects, words: typeof WHILE_IT_LASTS): EffectLine[] =>
  (Object.keys(words) as (keyof ChoiceEffects)[]).flatMap((key) => {
    // Key and value belong to the same entry, which the type cannot say.
    const read = words[key] as ((value: unknown) => EffectLine[]) | undefined
    return effects[key] === undefined || !read ? [] : read(effects[key])
  })

export interface QuestionView {
  title: string
  question: string
  usual: string
  daysLeft: number
  options: {
    id: string
    name: string
    description: string
    suits: string
    lasting: EffectLine[]
    atOnce: EffectLine[]
    cost: number
    canPay: boolean
  }[]
}

export interface AnswerView {
  title: string
  name: string
  note: string | null
  lasting: EffectLine[]
  /** 0 once the event is over. */
  daysLeft: number
  brought: number
}

const getTitle = (eventId: string): string => getEventDefinition(eventId)?.name ?? eventId
const getDaysLeft = (state: GameState, endTick: number): number =>
  Math.max(0, Math.ceil((endTick - state.tick) / TICKS_PER_DAY))

/** What waits for an answer in this world. */
export function getQuestionView(state: GameState, world: WorldId): QuestionView | null {
  const found = getOpenQuestion(state, world)
  if (!found) return null
  const { open, choice } = found
  const payer = getPayer(state, world)
  const cash = payer === undefined ? 0 : (getAccount(state, payer)?.cash ?? 0)
  return {
    title: getTitle(open.eventId),
    question: choice.question,
    usual: choice.usual,
    daysLeft: getDaysLeft(state, open.endTick),
    options: choice.options.map(({ effects, ...words }) => {
      const cost = getChoiceCost(state, effects)
      return {
        ...words,
        lasting: describe(effects, WHILE_IT_LASTS),
        atOnce: describe(effects, AT_ONCE),
        cost,
        canPay: cost <= cash,
      }
    }),
  }
}

/** What the player decided, while it counts and shortly after. */
export function getAnswerView(state: GameState, world: WorldId): AnswerView | null {
  const open = state.eventChoices.open[world]
  const option = open && findOption(open.choiceId, open.optionId)
  if (!option || !isFeatureOn('eventChoices')) return null
  return {
    title: getTitle(open.eventId),
    name: option.name,
    note: open.note,
    lasting: describe(option.effects, WHILE_IT_LASTS),
    daysLeft: getDaysLeft(state, open.endTick),
    brought: open.brought,
  }
}
