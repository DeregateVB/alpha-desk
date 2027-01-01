import { getCommodityMove } from './commodities'
import {
  BANKRUPTCY_LOSS_DAYS,
  DAYS_PER_YEAR,
  DESK_HORIZON_DAYS,
  MEAN_REVERSION_PER_YEAR,
  PICTURE_HARDNESS,
  RUMOUR_TRUE,
  PRICE_NOISE,
  TICKS_PER_DAY,
  VERDICT_HARDNESS,
  VERDICT_TRADE_HARDNESS,
} from '../data/config'
import type { AccountId, AssetDefinition, AssetId, GameModifiers, GameState, StaffSkill, StockDefinition } from '../types/game'
import { FIRM_ID } from './accounts'
import { getNetYield } from './dividends'
import { getReserves, getResults, getStockCompany, getValueOfProfit } from './company'
import { getChainMove } from './chains'
import { INTEL } from '../data/catalystIntel'
import { getIntel, getOutlookPart } from './catalystIntel'
import { getOffer } from './mergers'
import { EYE_SOURCES } from '../data/eyes'
import { getPicturedReports, glanceAtPictures, readPictures } from './eyes'
import { getPendingEventMove, getWholeEventMove } from './events'
import { getDaysToReport, getExpectedValue, getNextReport, getReport } from './investors'
import { getMarket } from './listings'
import { getVerdicts } from './inquiries'
import { getRegime, getRegimeForecast } from './macro'
import { clampPrice } from './market'
import { rememberEach } from './remember'
import { getImaginedMove, getTippedMove } from './tips'
import { isFeatureOn, onlyOn } from './switches'
import { getComingLosses } from './tradeContracts'

/**
 * What there is to know about an asset before trading it. This is the force
 * pipeline seen from the other side: a force moves a price, and a signal tells
 * how far it is still going to move. To let traders react to something new, add
 * a signal. To take one away, delete it: nothing else names them.
 *
 * Signals are the truth. What a trader makes of it is up to `opinions.ts`.
 */
export interface Signal {
  /** Also the reason noted on a trade. */
  id: string
  /** Why someone buys when it is positive, and sells when it is negative. */
  buyReason: string
  sellReason: string
  /** Something that just happened, so that a large one cannot wait. */
  isSudden?: boolean
  /** The skill of a trader that it takes. Without one, it is their usual skill. */
  skill?: StaffSkill
  /** How rarely traders think of it, see `Clue`. 1 without a number. */
  hardness?: number
  /** What it seems to mean at first. The same as `read` if it is missing. */
  glance?: SignalReader
  /** What the people of the account say it is, where that can be wrong. The same as `read` if it is missing. */
  told?: SignalReader
  /** What is left of the hardness, such as for a company that somebody of the account knows well. All of it if it is missing. */
  eased?: SignalReader
  /** Nobody can look it up yet, so before the end of a trade the player only hears of it as what a trader believes. */
  isSecret?: boolean
  /**
   * Expected return over the next `DESK_HORIZON_DAYS`. 0.05 = 5%. The account only
   * matters for what its own people found out.
   */
  read: SignalReader
}

type SignalReader = (
  state: GameState,
  mods: GameModifiers,
  accountId: AccountId,
) => (def: AssetDefinition) => number

/** The signal that takes thinking on. A trader notes what they followed. */
export const CHAINS = 'chains'

/** Nobody expects more than this from one glance at a company. */
const GLANCE_LIMIT = 0.5

const SURE_LOSS = 0.7

const HORIZON_YEARS = DESK_HORIZON_DAYS / DAYS_PER_YEAR
/** Part of a gap to the fair value that closes within `years`. */
const getClosedShare = (years: number) => 1 - Math.exp(-MEAN_REVERSION_PER_YEAR * years)

/** Reads a fund through its stocks. An inverse fund gains what they lose. */
function throughStocks(
  state: GameState,
  readStock: (def: StockDefinition) => number,
): (def: AssetDefinition) => number {
  const { byId } = getMarket(state)
  // Many funds hold the same stocks.
  const known = new Map<AssetId, number>()
  const readOnce = (def: StockDefinition): number => {
    const value = known.get(def.id) ?? readStock(def)
    known.set(def.id, value)
    return value
  }
  return (def) => {
    if (def.kind === 'stock') return readOnce(def)
    let sum = 0
    let total = 0
    for (const { assetId, weight } of def.constituents) {
      const stock = byId.get(assetId)
      if (stock?.kind !== 'stock') continue
      const size = weight * ((state.assets[assetId]?.price ?? stock.basePrice) / stock.basePrice)
      sum += size * readOnce(stock)
      total += size
    }
    const move = total > 0 ? sum / total : 0
    return def.inverse ? -move : move
  }
}

/** What swings around the expected value add on average: a rise gains more than a fall loses. */
const getSwingGain = ({ volatility }: StockDefinition) =>
  ((PRICE_NOISE * volatility) ** 2 * getClosedShare(2 * HORIZON_YEARS)) / (4 * MEAN_REVERSION_PER_YEAR)

/** Whether an analyst of the account follows the outlook of this company, so that it is its own reason. */
const readOutlook: Signal['read'] = (state, _mods, accountId) => {
  const intel = getIntel(state, accountId)
  return throughStocks(state, (def) => (intel(def) > 0 ? getOutlookPart(state, def) : 0))
}

/** Talk about a sale or a sale under way, as far as an analyst trusts it. */
const readDeals: Signal['read'] = (state, _mods, accountId) => {
  if (!isFeatureOn('mergers') || state.mergers.length === 0) return () => 0
  const intel = getIntel(state, accountId)
  return throughStocks(state, (def) => {
    const merger = state.mergers.find(({ targetId }) => targetId === def.id)
    const sure = merger ? intel(def) : 0
    const price = state.assets[def.id]?.price ?? 0
    const offer = merger && sure > 0 && price > 0 ? getOffer(state, merger) : 0
    return offer > 0 ? sure * (merger?.isRumour ? RUMOUR_TRUE : 1) * Math.log(offer / price) : 0
  })
}

const easeByIntel: Signal['read'] = (state, _mods, accountId) => {
  const intel = getIntel(state, accountId)
  const { byId } = getMarket(state)
  return ({ id }) => {
    const def = byId.get(id)
    return def?.kind === 'stock' ? 1 - INTEL.easing * intel(def) : 1
  }
}

/** A price that is off what investors expect comes back over time. */
const readValue: Signal['read'] = (state) => {
  const readStock = (def: StockDefinition) => {
    const price = state.assets[def.id]?.price ?? def.basePrice
    const expected = clampPrice(def, getExpectedValue(state, def))
    return Math.log(expected / price) * getClosedShare(HORIZON_YEARS)
  }
  const read = throughStocks(state, readStock)
  return (def) => read(def) + (def.kind === 'stock' ? getSwingGain(def) : 0)
}

/**
 * Cheap for the profit in the last report, as anyone can see. That the customers are
 * leaving, or that the inputs got dearer since, takes a second thought.
 */
const glanceAtValue: Signal['read'] = (state) =>
  throughStocks(state, (def) => {
    const price = state.assets[def.id]?.price ?? def.basePrice
    const simple = clampPrice(def, getValueOfProfit(def, getReport(state, def).profitAnnual))
    const gap = Math.min(GLANCE_LIMIT, Math.max(-GLANCE_LIMIT, Math.log(simple / price)))
    return gap * getClosedShare(HORIZON_YEARS)
  })

/**
 * The next report corrects what investors think. Whoever knows the company well sees
 * it coming, such as growth that is about to end.
 */
const readReports: Signal['read'] = (state, _mods, accountId) => {
  const intel = getIntel(state, accountId)
  return throughStocks(state, (def) => {
    const yearsLeft = HORIZON_YEARS - getDaysToReport(state, def) / DAYS_PER_YEAR
    if (yearsLeft <= 0) return 0
    const now = clampPrice(def, getExpectedValue(state, def))
    const next = clampPrice(def, getExpectedValue(state, def, getNextReport(state, def)))
    // The outlook is a reason of its own where an analyst follows it, so it does not count twice.
    return Math.log(next / now) * getClosedShare(yearsLeft) - (intel(def) > 0 ? getOutlookPart(state, def) : 0)
  })
}

/** The mood of the market lifts or drags every stock. A shift counts once in sight. */
const readMarket: Signal['read'] = (state, mods) => {
  const forecast = getRegimeForecast(state, mods)
  const yearsLeft = forecast ? forecast.ticksLeft / TICKS_PER_DAY / DAYS_PER_YEAR : HORIZON_YEARS
  const now = Math.min(HORIZON_YEARS, yearsLeft)
  // The pull to the fair value eats up what came first, so the later drift counts more.
  const later = getClosedShare(HORIZON_YEARS - now)
  const first = getClosedShare(HORIZON_YEARS) - later
  const move =
    (getRegime(state).driftAnnual * first + (forecast?.regime.driftAnnual ?? 0) * later) /
    MEAN_REVERSION_PER_YEAR
  return throughStocks(state, () => move)
}

/** Good times are here, so they stay. */
const glanceAtMarket: Signal['read'] = (state) => {
  const move = (getRegime(state).driftAnnual * getClosedShare(HORIZON_YEARS)) / MEAN_REVERSION_PER_YEAR
  return throughStocks(state, () => move)
}

const readNews: Signal['read'] = (state) => throughStocks(state, getPendingEventMove(state))

/** The whole story, although most of it may be in the price already. */
const glanceAtNews: Signal['read'] = (state) => throughStocks(state, getWholeEventMove(state))

const readTips: Signal['read'] = (state, _mods, accountId) =>
  throughStocks(state, isFeatureOn('newsAnalysts') ? getTippedMove(state, accountId) : () => 0)

const readChains: Signal['read'] = (state) => {
  const stocks = throughStocks(state, getChainMove(state))
  const commodity = getCommodityMove(state)
  return (def) => (def.kind === 'etf' && def.goodId ? commodity(def.goodId) : stocks(def))
}

/**
 * A price never sinks all the way, so a dying company still looks as if it could be a bargain.
 * Only this tells that the last cent goes too. `SURE_LOSS` is what most of those lose that
 * could close within the horizon, because a few get back on their feet.
 */
const readBankruptcy: Signal['read'] = (state) =>
  throughStocks(state, (def) => {
    const company = getStockCompany(state, def)
    const daysLeft = getReserves(company) * BANKRUPTCY_LOSS_DAYS
    if (daysLeft > DESK_HORIZON_DAYS || getResults(state, company).profitAnnual >= 0) return 0
    return -(1 - (1 - SURE_LOSS) * (daysLeft / DESK_HORIZON_DAYS))
  })

/** Customers who are about to leave take their orders with them. Nobody hears of it before they go. */
const readContracts: Signal['read'] = (state) => {
  if (!isFeatureOn('trade')) return () => 0
  const losses = getComingLosses(state)
  return throughStocks(state, ({ id }) =>
    (losses.get(id) ?? []).reduce((move, { share, days }) => {
      const yearsLeft = HORIZON_YEARS - days / DAYS_PER_YEAR
      return yearsLeft > 0 ? move + Math.log(1 - share) * getClosedShare(yearsLeft) : move
    }, 0),
  )
}

/** What the people who run a company will do to it, as far as an analyst knows them. Pictures may show a part of it already. */
const readPeople =
  (kind: 'truth' | 'told'): Signal['read'] =>
  (state, _mods, accountId) => {
    const getVerdict = getVerdicts(state, accountId)
    if (!getVerdict) return () => 0
    const getSeen = getPicturedReports(state)
    return throughStocks(state, (def) => getVerdict(def.id)?.moves[kind].slice(getSeen(def)).reduce((sum, move) => sum + move, 0) ?? 0)
  }

/** Whoever knows a company knows whom it depends on. */
const easeContracts: Signal['read'] = (state, _mods, accountId) => {
  const getVerdict = getVerdicts(state, accountId)
  return ({ id }) => (getVerdict?.(id) ? VERDICT_TRADE_HARDNESS : 1)
}

/** What a trader sees in pictures from above, one signal for each source. Without pictures it is nothing. */
const PICTURES = EYE_SOURCES.map(({ id, buyReason, sellReason, skill }): Signal => ({
  id,
  buyReason,
  sellReason,
  isSecret: true,
  skill,
  hardness: PICTURE_HARDNESS,
  glance: (state) => throughStocks(state, glanceAtPictures(state, id)),
  read: (state) => throughStocks(state, readPictures(state, id)),
}))

const readIncome: Signal['read'] = (_state, mods) => (def) => getNetYield(def, mods) * HORIZON_YEARS

export const SIGNALS: readonly Signal[] = [
  { id: 'value', buyReason: 'Looks cheap', sellReason: 'Looks expensive', skill: 'quant', hardness: 0.7, glance: glanceAtValue, read: readValue },
  { id: 'reports', buyReason: 'Expects a strong report', sellReason: 'Expects a weak report', isSecret: true, skill: 'quant', hardness: 1.8, read: readReports },
  { id: 'outlook', buyReason: 'An analyst expects a raised outlook', sellReason: 'An analyst expects a lowered outlook', isSecret: true, skill: 'macroSense', hardness: INTEL.hardness.outlook, glance: () => () => 0, eased: easeByIntel, read: readOutlook },
  { id: 'deals', buyReason: 'An analyst expects the sale', sellReason: 'An analyst doubts the sale', skill: 'riskControl', hardness: INTEL.hardness.deals, glance: () => () => 0, eased: easeByIntel, read: readDeals },
  { id: 'market', buyReason: 'Market is rising', sellReason: 'Market is falling', skill: 'macroSense', glance: glanceAtMarket, read: readMarket },
  { id: 'news', buyReason: 'Good news', sellReason: 'Bad news', isSudden: true, skill: 'execution', hardness: 0.2, glance: glanceAtNews, read: readNews },
  { id: 'tips', buyReason: 'Tip from an analyst', sellReason: 'Warning from an analyst', hardness: 0.2, read: readTips },
  { id: CHAINS, buyReason: 'Its costs or prices will get better', sellReason: 'Its costs or prices will get worse', isSecret: true, skill: 'macroSense', hardness: 2.5, glance: () => () => 0, read: readChains },
  { id: 'bankruptcy', buyReason: 'Will survive', sellReason: 'Could go bankrupt', skill: 'riskControl', hardness: 0.7, glance: () => () => 0, read: readBankruptcy },
  { id: 'contracts', buyReason: 'Its customers are happy', sellReason: 'Could lose a large customer', isSecret: true, skill: 'riskControl', hardness: 2, glance: () => () => 0, eased: easeContracts, read: readContracts },
  { id: 'people', buyReason: 'Well run, says an analyst', sellReason: 'Badly run, says an analyst', isSecret: true, hardness: VERDICT_HARDNESS, told: readPeople('told'), read: readPeople('truth') },
  { id: 'income', buyReason: 'Pays well', sellReason: 'Pays little', hardness: 0.4, read: readIncome },
  ...PICTURES,
]

export interface Outlook {
  /** Expected return over the horizon, before trading costs. */
  expected: number
  /** The signals that speak most for and against it. Null if none does. */
  best: string | null
  worst: string | null
  /** The part of it that just happened. */
  sudden: number
  /** What each signal says, by its id. */
  parts: Readonly<Record<string, number>>
  /** What each seems to say at first. */
  glances: Readonly<Record<string, number>>
  /** What the account's own people say instead of the truth, and what they make easier to see. Only where there is something. */
  told: Readonly<Record<string, number>>
  eased: Readonly<Record<string, number>>
}

const readSignals = (state: GameState, mods: GameModifiers, signals: readonly Signal[], accountId: AccountId) =>
  onlyOn('signal', signals).map(({ id, isSudden, read, glance, told, eased }) => ({
    id,
    isSudden,
    read: read(state, mods, accountId),
    glance: glance?.(state, mods, accountId),
    tell: told?.(state, mods, accountId),
    ease: eased?.(state, mods, accountId),
  }))

/** The only place where signals are combined. Reads the state once, then answers per asset. */
export function getOutlooks(
  state: GameState,
  mods: GameModifiers,
  signals: readonly Signal[] = SIGNALS,
  accountId: AccountId = FIRM_ID,
): (def: AssetDefinition) => Outlook {
  // Most of the time nobody at the desk needs one, so nothing is read before somebody asks.
  let readers: ReturnType<typeof readSignals> | undefined
  return rememberEach((def: AssetDefinition) => {
    readers ??= readSignals(state, mods, signals, accountId)
    const parts: Record<string, number> = {}
    const glances: Record<string, number> = {}
    const told: Record<string, number> = {}
    const eased: Record<string, number> = {}
    const outlook: Outlook = { expected: 0, best: null, worst: null, sudden: 0, parts, glances, told, eased }
    let highest = 0
    let lowest = 0
    for (const { id, isSudden, read, glance, tell, ease } of readers) {
      const value = read(def)
      if (!Number.isFinite(value)) continue
      outlook.expected += value
      parts[id] = value
      if (tell) told[id] = tell(def)
      if (ease) eased[id] = ease(def)
      const first = glance?.(def) ?? told[id] ?? value
      glances[id] = Number.isFinite(first) ? first : value
      if (isSudden) outlook.sudden += value
      if (value > highest) [highest, outlook.best] = [value, id]
      if (value < lowest) [lowest, outlook.worst] = [value, id]
    }
    return outlook
  })
}

/**
 * How much a price has run up or down lately. It says nothing about what comes
 * next, but beginners think it does.
 */
export function getHype(state: GameState, def: AssetDefinition): number {
  const asset = state.assets[def.id]
  if (!asset || asset.history.length === 0) return 0
  const average = asset.history.reduce((sum, price) => sum + price, 0) / asset.history.length
  return Math.log(asset.price / average)
}

/** What false tips of the account's own analysts make a price seem to do. A trap like `getHype`. */
export const getRumour = (
  state: GameState,
  accountId: AccountId,
): ((def: AssetDefinition) => number) =>
  throughStocks(state, isFeatureOn('newsAnalysts') ? getImaginedMove(state, accountId) : () => 0)
