import { DESK_HORIZON_DAYS, DESK_HURDLE } from '../data/config'
import { MISTAKES } from '../data/mistakes'
import { LIFE_GOALS_BY_ID } from '../data/lifeGoals'
import { LEANING_WORDS } from '../data/wishes'
import type { AccountId, AssetId, DeskPosition, DeskTrade, GameState, Mistake, OptionContract, OptionKind, ThoughtChain, TradeMemory, TradeThought } from '../types/game'
import { FIRM_ID } from './accounts'
import { getDirection, getThoughts, getTraderStyle, HYPE, RUMOUR } from './desk'
import { getGoodName } from './goods'
import { getMarket } from './listings'
import { getMoveLabel } from './moves'
import { SIGNALS } from './signals'

/**
 * Tells why a trade was made, from what was noted at that moment. Nothing here is made up
 * afterwards. What nobody can know yet stays out of an open trade: how much each thing
 * counts, what the trader overlooks, and how far off they are.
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

type Moves = Readonly<Record<string, number>>

/** How sure someone says they are, the surest first. */
const SURENESS: readonly { from: number; text: string }[] = [
  { from: 0.8, text: 'Completely sure' },
  { from: 0.62, text: 'Fairly sure' },
  { from: 0.45, text: 'Has doubts' },
  { from: 0, text: 'More of a guess' },
]
/** Someone who feels this much surer than they should be overrates themselves. */
const MUCH_TOO_SURE = 0.25

const describeSureness = ({ sure = 0, knows = 0 }: TradeThought, isOver: boolean): string => {
  const word = SURENESS.find(({ from }) => sure >= from)?.text ?? ''
  return isOver && sure - knows >= MUCH_TOO_SURE ? `${word}, but knew little about it` : word
}

const describe = (id: string, change: number): string => {
  const signal = SIGNALS.find((s) => s.id === id)
  return (change > 0 ? signal?.buyReason : signal?.sellReason) ?? ''
}

/** What was there to see but never came to their mind, the largest first. */
const findMissed = ({ signals, read }: TradeThought): StoryPart[] =>
  Object.entries(signals)
    .filter(([id, move]) => read && !(id in read) && Math.abs(move) >= JUDGED_RIGHT && describe(id, move))
    .sort(([, a], [, b]) => Math.abs(b) - Math.abs(a))
    .slice(0, SHOWN_PARTS)
    .map(([id, move]) => ({ text: describe(id, move), change: move }))

/** What they took for more or less than it was, because they stopped at the first thought. */
const findMisread = ({ signals, read = {} }: TradeThought): StoryPart[] =>
  Object.entries(read)
    .filter(([id, move]) => Math.abs(move - (signals[id] ?? 0)) >= JUDGED_RIGHT && describe(id, move))
    .map(([id, move]) => ({ text: `${describe(id, move)}, taken for`, change: move }))

/** The signals that speak for a higher price (`sign` 1) or a lower one, the strongest first. */
const readSignals = (moves: Moves, sign: number, isOver: boolean, isOwnView: boolean): StoryPart[] =>
  SIGNALS.filter(({ isSecret }) => isOver || isOwnView || !isSecret)
    .map((signal) => ({ signal, change: moves[signal.id] ?? 0 }))
    .filter(({ change }) => change * sign >= MIN_SHOWN)
    .sort((a, b) => (b.change - a.change) * sign)
    .slice(0, SHOWN_PARTS)
    .map(({ signal, change }) => ({ text: change > 0 ? signal.buyReason : signal.sellReason, change: isOver ? change : null }))

/** Such as "Dear oil, then dearer transport, which it needs". */
const describeChain = ({ links, isSold }: ThoughtChain): string => {
  const words = links.map(({ goodId, isDearer }, i) => {
    const isLast = i === links.length - 1
    return `${isLast ? (isDearer ? 'dearer' : 'cheaper') : isDearer ? 'dear' : 'cheap'} ${getGoodName(goodId).toLowerCase()}`
  })
  const text = `${words.join(', then ')}, which it ${isSold ? 'sells' : 'needs'}`
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const describeMemory = ({ gain, name }: TradeMemory): StoryPart => ({
  text: `${gain > 0 ? 'Made good money' : 'Lost money'} with ${name ? `${name}, of the same industry` : 'it before'}`,
  change: gain,
})

/** `isOver`: the player may now hear what the trader could not know, and how far off they were. */
function tell(thought: TradeThought, side: Side, isOver: boolean, option?: OptionKind): StoryLine[] {
  // Whoever buys a put looks for what speaks for a fall.
  const direction = getDirection(side, option)
  const sign = direction === 'buy' ? 1 : -1
  // What they saw themselves, and afterwards what was really there.
  const moves = isOver ? thought.signals : (thought.read ?? thought.signals)
  const saw = readSignals(moves, sign, isOver, thought.read !== undefined)
  const against = readSignals(moves, -sign, isOver, thought.read !== undefined)
  const trap = thought.trap === null ? undefined : TRAPS[thought.trap]?.[direction]
  const isTrapped = trap && Math.abs(thought.tempted) >= MIN_SHOWN && (isOver || thought.trap !== RUMOUR)
  const isOff = Math.abs(thought.believed - thought.expected) >= JUDGED_RIGHT
  const isTooLittle = side === 'sell' && !option && thought.believed >= 0
  // Whoever buys was drawn to it, and whoever sells away from it.
  const nature = thought.nature && LEANING_WORDS[thought.nature][side === 'buy' ? 'more' : 'less'].reason
  const goal = thought.goalId && LIFE_GOALS_BY_ID.get(thought.goalId)?.name
  return [
    { label: 'Spoke for it', parts: saw.length > 0 ? saw : [{ text: isOver ? 'Nothing' : 'Little that anyone could see', change: null }] },
    { label: 'Spoke against it', parts: against },
    { label: 'Never thought of', parts: isOver ? findMissed(thought) : [] },
    { label: 'Thought too simply', parts: isOver ? findMisread(thought) : [] },
    { label: 'Thought ahead', parts: thought.chain ? [{ text: describeChain(thought.chain), change: null }] : [] },
    { label: 'Next to its rivals', parts: thought.peers ? [{ text: thought.peers > 0 ? 'Looked better than most of them' : 'Looked worse than most of them', change: null }] : [] },
    { label: 'Crowded', parts: thought.crowd ? [{ text: `Trading firms held ${Math.round(thought.crowd * 100)}% of its shares`, change: null }] : [] },
    { label: 'Fell for', parts: isTrapped ? [{ text: trap, change: thought.tempted }] : [] },
    { label: 'Remembered', parts: thought.memory ? [describeMemory(thought.memory)] : [] },
    { label: 'What decided it', parts: nature ? [{ text: goal ? `${nature}, because of a goal in life: ${goal.toLowerCase()}` : nature, change: null }] : [] },
    { label: 'Expected', parts: [{ text: isTooLittle ? 'Too little to keep it' : '', change: thought.believed }] },
    { label: 'How sure', parts: thought.sure === undefined ? [] : [{ text: describeSureness(thought, isOver), change: null }] },
    {
      label: 'Really likely then',
      parts: isOver ? [{ text: isOff ? '' : 'They judged it well', change: thought.expected }] : [],
    },
  ].filter(({ parts }) => parts.length > 0)
}

/** Compares the idea with how it went, because a good idea can lose and a bad one can win. */
function getVerdict({ profit, costs = 0, opened, option, income = 0 }: DeskTrade): string | null {
  if (profit === null || !opened) return null
  if (option) {
    const isRight = (option === 'call' ? opened.expected : -opened.expected) > DESK_HURDLE
    if (profit > 0) return isRight ? 'A good idea that worked out.' : 'Lucky. Little spoke for it when they bought.'
    return isRight ? 'A good idea, but the price did not go far enough in time.' : `A mistake. Little spoke for a ${option === 'call' ? 'rise' : 'fall'}.`
  }
  const isGoodIdea = opened.expected > DESK_HURDLE
  if (profit <= 0 && profit + income > 0) return 'The price fell a little, but the dividends made up for it.'
  if (profit > 0) return isGoodIdea ? 'A good idea that worked out.' : 'Lucky. Little spoke for it when they bought.'
  if (profit + costs > 0) return 'The price went up, but not enough to pay the costs.'
  if (isGoodIdea) return 'A good idea, but the price went another way.'
  const mistake = opened.believed - opened.expected
  return opened.trap === null || opened.tempted < mistake / 2
    ? 'A mistake. They thought it was worth more than it was.'
    : `A mistake. They fell for ${opened.trap === RUMOUR ? 'a false story' : 'a price that had just gone up'}.`
}

/** What they take from it, in their own words. */
const tellMistake = ({ matter, isLearned }: Mistake, profit: number | null): StoryPart => ({
  text: isLearned
    ? (MISTAKES[matter]?.lesson ?? '')
    : (profit ?? 0) < 0 ? 'Nothing. They blame bad luck' : 'Nothing. They think it was skill',
  change: null,
})

/** What stands behind an order. Null if nobody decided it, or if it was never noted. */
export function getTradeStory(trade: DeskTrade): TradeStory | null {
  const { actionType, thought, opened, cause, mistake, option } = trade
  if (actionType === 'buy') return thought ? tellPurchase(thought, option) : null
  const surprise = cause && getMoveLabel(cause)
  const chapters = [
    { title: 'When they bought', lines: opened ? tell(opened, 'buy', true, option) : [] },
    { title: 'Meanwhile', lines: surprise ? [{ label: 'Moved the price', parts: [{ text: surprise, change: null }] }] : [] },
    { title: 'When they sold', lines: thought ? tell(thought, 'sell', true, option) : [] },
    { title: 'Afterwards', lines: mistake ? [{ label: 'What they learned', parts: [tellMistake(mistake, trade.profit)] }] : [] },
  ].filter(({ lines }) => lines.length > 0)
  return opened || thought ? { verdict: getVerdict(trade), chapters } : null
}

const tellPurchase = (thought: TradeThought, option?: OptionKind): TradeStory => ({
  verdict: null,
  chapters: [{ title: 'When they bought', lines: tell(thought, 'buy', false, option) }],
})

export const getPositionStory = ({ thought }: DeskPosition): TradeStory | null =>
  thought ? tellPurchase(thought) : null

export const getContractStory = ({ thought, kind }: OptionContract): TradeStory | null => (thought ? tellPurchase(thought, kind) : null)

export interface OpinionView {
  traderId: string
  name: string
  style: string
  /** What they would put into it, in dollars. 0 if they would not buy it. */
  wants: number
  lines: readonly StoryLine[]
}

/** Nothing has happened yet, so it is told as it is now. */
const NOW: Readonly<Record<string, string>> = {
  'Spoke for it': 'Speaks for it',
  'Spoke against it': 'Speaks against it',
  'Fell for': 'Impressed by',
  Remembered: 'Remembers',
  Expected: 'Expects',
}

/** What the traders of an account think of an asset now, side by side. */
export const getOpinionViews = (state: GameState, assetId: AssetId, accountId: AccountId = FIRM_ID): OpinionView[] => {
  const def = getMarket(state).byId.get(assetId)
  if (!def) return []
  return getThoughts(state, accountId, def).map(({ trader, thought, wants }) => ({
    traderId: trader.id,
    name: trader.name,
    style: getTraderStyle(trader).name,
    wants,
    lines: tell(thought, 'buy', false).map((line) => ({ ...line, label: NOW[line.label] ?? line.label })),
  }))
}

/** For how long traders look ahead. */
export const STORY_DAYS = DESK_HORIZON_DAYS
