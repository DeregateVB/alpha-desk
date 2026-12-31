import { TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { foundCompany } from '../src/engine/actions'
import { runBigOrders } from '../src/engine/bigOrders'
import { runBosses } from '../src/engine/bossStage'
import { updateBrands } from '../src/engine/brandStage'
import { getResults } from '../src/engine/company'
import { runDepartments } from '../src/engine/departmentStage'
import { processEvents } from '../src/engine/events'
import { countLines, getMainCompany } from '../src/engine/factory'
import { runFactories } from '../src/engine/factoryStage'
import { processFoundings } from '../src/engine/founding'
import { reviewFunds } from '../src/engine/fundMembers'
import { updateGoods } from '../src/engine/goodsMarket'
import { growCompanies } from '../src/engine/growth'
import { getExpectedValue, publishReports } from '../src/engine/investors'
import { getMarket } from '../src/engine/listings'
import { updateMacro } from '../src/engine/macro'
import { clampPrice } from '../src/engine/market'
import { runMaterials } from '../src/engine/materials'
import { getOffer, runMergers } from '../src/engine/mergers'
import { runSpinOffs } from '../src/engine/spinOffs'
import { getModifiers } from '../src/engine/modifiers'
import { updateProductMarkets } from '../src/engine/productMarkets'
import { updateQuality } from '../src/engine/qualityMarket'
import { planResearch } from '../src/engine/research'
import { getUsualLevel } from '../src/engine/quality'
import { processBankruptcies } from '../src/engine/stockMarket'
import { runSubsidiaries } from '../src/engine/subsidiaries'
import { whenOn } from '../src/engine/switches'
import { runTrade } from '../src/engine/trade'
import type { TickStage } from '../src/engine/tick'
import type { GameState } from '../src/types/game'
import { dollars } from './format'
import { fillKeyPosts, growFactory, hireFactoryManager, withHabits } from './players'
import { unwrap } from './setups'

/**
 * The world of companies on its own, one step per market day and without trading. A price is
 * simply what investors expect. That is about 15 times as fast as whole ticks, so many hours
 * of play fit into minutes. Whatever depends on how prices swing needs a scenario.
 */
const STAGES: readonly TickStage[] = [
  updateMacro,
  processEvents,
  updateProductMarkets,
  updateGoods,
  growCompanies,
  whenOn('bosses', runBosses, (state) => state),
  planResearch,
  runDepartments,
  updateQuality,
  updateBrands,
  runMaterials,
  runSubsidiaries,
  runFactories,
  runBigOrders,
  whenOn('trade', runTrade, (state) => state),
  processBankruptcies,
  runMergers,
  whenOn('spinOffs', runSpinOffs, (state) => state),
  processFoundings,
  publishReports,
  reviewFunds,
]

const PRICES_EVERY = 21

export function runWorldDay(state: GameState): GameState {
  let next: GameState = { ...state, tick: state.tick + TICKS_PER_DAY }
  const mods = getModifiers(next)
  for (const stage of STAGES) next = stage(next, TICK_DT, mods)
  return (next.tick / TICKS_PER_DAY) % PRICES_EVERY === 0 ? withExpectedPrices(next) : next
}

function withExpectedPrices(state: GameState): GameState {
  const assets = { ...state.assets }
  for (const def of getMarket(state).stocks) {
    const asset = assets[def.id]
    const merger = state.mergers.find(({ targetId, isRumour }) => targetId === def.id && !isRumour)
    const price = merger ? getOffer(state, merger) : getExpectedValue(state, def)
    if (asset) assets[def.id] = { ...asset, price: clampPrice(def, price) }
  }
  return { ...state, assets }
}

export const DAYS_PER_HOUR = 3_600
const player = withHabits(growFactory, hireFactoryManager(0.03), fillKeyPosts(0.006))

export function ageWorld(state: GameState, days: number): GameState {
  for (let day = 0; day < days; day++) state = runWorldDay(state)
  return state
}

/** A company founded in this world now, and how it does. One row of a Markdown table. */
export function playLateStart(world: GameState, industryId: string, hours: number): string {
  let state = unwrap(foundCompany(world, industryId, 'Brightline'))
  const [own] = getMainCompany(state)?.company.lines ?? []
  const goodId = own?.goodId ?? ''
  const age = world.tick / TICKS_PER_DAY / DAYS_PER_HOUR
  const row = [age.toFixed(1), industryId, `${own?.technology}`, getUsualLevel(state.goods, goodId).toFixed(1)]
  const steps = Math.round(hours * 4)
  for (let step = 1; step <= steps; step++) {
    for (let day = 0; day < DAYS_PER_HOUR / 4; day++) state = runWorldDay(player(state))
    const main = getMainCompany(state)
    row.push(main ? `${countLines(main.factory)} / ${dollars(getResults(state, main.company).profitAnnual)}` : 'closed')
  }
  const line = getMainCompany(state)?.company.lines[0]
  return [...row, `${line?.technology}`, getUsualLevel(state.goods, goodId).toFixed(1)].join(' | ')
}
