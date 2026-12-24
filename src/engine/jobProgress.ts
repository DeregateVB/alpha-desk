import { CLIENT_TYPES_BY_ID } from '../data/clients'
import type { ClientJob, GameState } from '../types/game'
import { getStanding } from './clients'
import { getTradeView, getTraderDeskView, type PositionView, type TradeView } from './selectors'
import { isWorking } from './staffMember'

/** How a trader does with the money of a client, and why. Only reads. */

export interface JobProgress {
  /** Part of the time that is over, 0 to 1. */
  time: number
  /** Money made or lost so far, and where it comes from. */
  result: number
  openResult: number
  /** Everything that is not in open trades: closed trades, dividends and costs. */
  closedResult: number
  /** What the same money would have made in the index fund. */
  indexResult: number
  /** The gain at the end if it goes on like this. Null while it is too early to tell. */
  paceGain: number | null
  /** Money still missing for the gain that the client wants. 0 once it is reached, null without such a wish. */
  missing: number | null
  /** What may still be lost before the client leaves. Null if they always stay. */
  lossLeft: number | null
  style: { name: string; description: string }
  notes: ProgressNote[]
  positions: PositionView[]
  /** Their trades for this client, newest first. */
  trades: TradeView[]
  best: TradeView | null
  worst: TradeView | null
}

/** Something that helps or hinders, in one sentence. */
export interface ProgressNote {
  id: string
  text: string
  isGood: boolean
}

/** Before this part of the time, one lucky trade would promise anything. */
const TELLS_FROM = 0.2
const TIRED = 0.6
const UNHAPPY = 0.4
const MARKET_MOVE = 0.02

const percent = (share: number): string => `${Math.round(Math.abs(share) * 100)}%`

interface Facts {
  isWorking: boolean
  /** Part of the money that is in shares. */
  invested: number
  /** Part of the money that they handle well. */
  handles: number
  burnout: number
  morale: number
  marketGain: number
}

/** What may explain how it goes. A new reason is one entry that returns null when it does not count. */
const NOTES: readonly { id: string; read: (facts: Facts) => Omit<ProgressNote, 'id'> | null }[] = [
  {
    id: 'rest',
    read: (facts) => (facts.isWorking ? null : { text: 'Rests now and does not trade.', isGood: false }),
  },
  {
    id: 'handles',
    read: ({ handles }) =>
      handles < 0.95
        ? { text: `Handles only ${percent(handles)} of this money well. The rest lies idle.`, isGood: false }
        : { text: 'Can handle all of this money.', isGood: true },
  },
  {
    id: 'invested',
    read: ({ invested, handles }) =>
      invested < 0.5 * Math.min(1, handles)
        ? { text: `Only ${percent(invested)} is invested. The rest waits for a good idea.`, isGood: false }
        : null,
  },
  {
    id: 'burnout',
    read: ({ burnout }) =>
      burnout > TIRED ? { text: `Is tired, with ${percent(burnout)} burnout, and gets less done.`, isGood: false } : null,
  },
  {
    id: 'morale',
    read: ({ morale }) =>
      morale < UNHAPPY ? { text: `Is unhappy, with ${percent(morale)} morale, and gets less done.`, isGood: false } : null,
  },
  {
    id: 'market',
    read: ({ marketGain }) => {
      if (Math.abs(marketGain) < MARKET_MOVE) return null
      const isGood = marketGain > 0
      return { text: `The whole market ${isGood ? 'rose' : 'fell'} ${percent(marketGain)}, which ${isGood ? 'helps' : 'hurts'} almost every trade.`, isGood }
    },
  },
]

/** Null for a job whose trader is not there any more. */
export function getJobProgress(state: GameState, job: ClientJob): JobProgress | null {
  const trader = state.staff.find(({ id }) => id === job.staffId)
  if (!trader) return null
  const { worth, gain, marketGain } = getStanding(state, job)
  const desk = getTraderDeskView(state, trader)
  const trades = state.desk.trades
    .filter(({ traderId, tick }) => traderId === job.staffId && tick >= job.startTick)
    .map((trade) => getTradeView(state, trade))
  const closed = trades.filter(({ profit }) => profit !== null).sort((a, b) => (b.profit ?? 0) - (a.profit ?? 0))
  const time = Math.min(1, (state.tick - job.startTick) / Math.max(1, job.endsTick - job.startTick))
  const terms = CLIENT_TYPES_BY_ID.get(job.typeId)?.terms
  const result = worth - job.money
  const facts: Facts = {
    isWorking: isWorking(trader),
    invested: worth > 0 ? desk.invested / worth : 0,
    handles: worth > 0 ? desk.handles / worth : 1,
    burnout: trader.burnout,
    morale: trader.morale,
    marketGain,
  }
  return {
    time,
    result,
    openResult: desk.openResult,
    closedResult: result - desk.openResult,
    indexResult: job.money * marketGain,
    paceGain: time >= TELLS_FROM ? gain / time : null,
    missing: terms?.minGain === undefined ? null : Math.max(0, job.money * terms.minGain - result),
    lossLeft: terms?.maxLoss === undefined ? null : Math.max(0, job.money * terms.maxLoss + result),
    style: desk.style,
    notes: NOTES.flatMap(({ id, read }) => {
      const note = read(facts)
      return note ? [{ id, ...note }] : []
    }),
    positions: desk.positions,
    trades,
    best: closed.find(({ profit }) => (profit ?? 0) > 0) ?? null,
    worst: closed.findLast(({ profit }) => (profit ?? 0) < 0) ?? null,
  }
}
