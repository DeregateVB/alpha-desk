import { DESK_HORIZON_DAYS, DESK_HURDLE } from '../data/config'
import { LEANING_WORDS } from '../data/wishes'
import type { DeskPosition, DeskTrade, TradeThought } from '../types/game'
import { HYPE, RUMOUR } from './desk'
import { getMoveLabel } from './moves'
import { SIGNALS } from './signals'

/**
 * Tells why a trade was made, from what was noted at that moment. Nothing here is made up
 * afterwards. What nobody can know yet stays out of an open trade: a report that is still
 * to come, how much each thing counts, and how far off the trader is.
 */

type Side = 'buy' | 'sell'

export interface StoryPart {
  text: string
  /** 0.05 = a rise of 5%. Null if there is no number to it. */
  change: number | null
}

export interface StoryLine {
  label: string
  parts: readonly StoryPart[]
}

export interface TradeStory {
  /** How it went, in one sentence. Null while the trade is open. */
  verdict: string | null
  /** One for each decision. */
  chapters: readonly { title: string; lines: readonly StoryLine[] }[]
}

/** Smaller parts are not worth a word. */
const MIN_SHOWN = 0.005
const SHOWN_PARTS = 3
/** Someone who is off by less judged it right. */
const JUDGED_RIGHT = 0.02

const TRAPS: Readonly<Record<string, Record<Side, string>>> = {
  [HYPE]: { buy: 'The price had just gone up a lot', sell: 'The price had just gone down a lot' },
  [RUMOUR]: { buy: 'A story that was not true', sell: 'A story that was not true' },
}

/** The signals that speak for a higher price (`sign` 1) or a lower one, the strongest first. */
const readSignals = ({ signals }: TradeThought, sign: number, isOver: boolean): StoryPart[] =>
  SIGNALS.filter(({ isSecret }) => isOver || !isSecret)
    .map((signal) => ({ signal, change: signals[signal.id] ?? 0 }))
    .filter(({ change }) => change * sign >= MIN_SHOWN)
    .sort((a, b) => (b.change - a.change) * sign)
    .slice(0, SHOWN_PARTS)
    .map(({ signal, change }) => ({ text: change > 0 ? signal.buyReason : signal.sellReason, change: isOver ? change : null }))

/** `isOver`: the player may now hear what the trader could not know, and how far off they were. */
function tell(thought: TradeThought, side: Side, isOver: boolean): StoryLine[] {
  const sign = side === 'buy' ? 1 : -1
  const saw = readSignals(thought, sign, isOver)
  const against = readSignals(thought, -sign, isOver)
  const trap = thought.trap === null ? undefined : TRAPS[thought.trap]?.[side]
  const isTrapped = trap && Math.abs(thought.tempted) >= MIN_SHOWN && (isOver || thought.trap !== RUMOUR)
  const isOff = Math.abs(thought.believed - thought.expected) >= JUDGED_RIGHT
  const isTooLittle = side === 'sell' && thought.believed >= 0
  // Only sales lean one way, and always away from keeping it.
  const nature = thought.nature && LEANING_WORDS[thought.nature].less.reason
  return [
    { label: 'Spoke for it', parts: saw.length > 0 ? saw : [{ text: isOver ? 'Nothing' : 'Little that anyone could see', change: null }] },
    { label: 'Spoke against it', parts: against },
    { label: 'Fell for', parts: isTrapped ? [{ text: trap, change: thought.tempted }] : [] },
    { label: 'What decided it', parts: nature ? [{ text: nature, change: null }] : [] },
    { label: 'Expected', parts: [{ text: isTooLittle ? 'Too little to keep it' : '', change: thought.believed }] },
    {
      label: 'Really likely then',
      parts: isOver ? [{ text: isOff ? '' : 'They judged it well', change: thought.expected }] : [],
    },
  ].filter(({ parts }) => parts.length > 0)
}

/** Compares the idea with how it went, because a good idea can lose and a bad one can win. */
function getVerdict({ profit, costs = 0, opened }: DeskTrade): string | null {
  if (profit === null || !opened) return null
  const isGoodIdea = opened.expected > DESK_HURDLE
  if (profit > 0) return isGoodIdea ? 'A good idea that worked out.' : 'Lucky. Little spoke for it when they bought.'
  if (profit + costs > 0) return 'The price went up, but not enough to pay the costs.'
  if (isGoodIdea) return 'A good idea, but the price went another way.'
  const mistake = opened.believed - opened.expected
  return opened.trap === null || opened.tempted < mistake / 2
    ? 'A mistake. They thought it was worth more than it was.'
    : `A mistake. They fell for ${opened.trap === RUMOUR ? 'a false story' : 'a price that had just gone up'}.`
}

/** What stands behind an order. Null if nobody decided it, or if it was never noted. */
export function getTradeStory(trade: DeskTrade): TradeStory | null {
  const { actionType, thought, opened, cause } = trade
  if (actionType === 'buy') return thought ? tellPurchase(thought) : null
  const surprise = cause && getMoveLabel(cause)
  const chapters = [
    { title: 'When they bought', lines: opened ? tell(opened, 'buy', true) : [] },
    { title: 'Meanwhile', lines: surprise ? [{ label: 'Moved the price', parts: [{ text: surprise, change: null }] }] : [] },
    { title: 'When they sold', lines: thought ? tell(thought, 'sell', true) : [] },
  ].filter(({ lines }) => lines.length > 0)
  return opened || thought ? { verdict: getVerdict(trade), chapters } : null
}

const tellPurchase = (thought: TradeThought): TradeStory => ({
  verdict: null,
  chapters: [{ title: 'When they bought', lines: tell(thought, 'buy', false) }],
})

export const getPositionStory = ({ thought }: DeskPosition): TradeStory | null =>
  thought ? tellPurchase(thought) : null

/** For how long traders look ahead. */
export const STORY_DAYS = DESK_HORIZON_DAYS
