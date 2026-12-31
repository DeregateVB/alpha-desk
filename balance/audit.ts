import { DESK_HURDLE, LOOK_DAYS, OPINION_DAYS, TICK_DT, TICKS_PER_DAY, TICKS_PER_SECOND } from '../src/data/config'
import { LOOK_PATIENCE } from '../src/data/skillCurves'
import { findWaiting, getApplicants } from '../src/engine/applicants'
import { readCurve } from '../src/engine/curve'
import { getOwnSkill, getTraderBudget } from '../src/engine/desk'
import { listenToPasses } from '../src/engine/desk/passes'
import type { PassNote, SkipNote } from '../src/engine/desk/passes'
import { getMarket } from '../src/engine/listings'
import { getLookAgainDays, getLookDays } from '../src/engine/looks'
import { getPersonModifiers } from '../src/engine/person'
import { getProgramEffects, getStudyTime } from '../src/engine/programs'
import { getInvestable } from '../src/engine/reserve'
import { covers } from '../src/engine/staffMember'
import { canDo } from '../src/engine/staffTasks'
import { runTick } from '../src/engine/tick'
import { getWatchlist } from '../src/engine/watchlist'
import type { GameState, StaffMember } from '../src/types/game'
import { dollars, percent } from './format'
import { loadFixed, loadStation } from './stations'

/**
 * Plays a firm for some minutes and says why its money moves or rests. It only listens to the desk
 * (`src/engine/desk/passes.ts`) and reads what the engine works out anyway, so the game plays on as
 * it would without it. Each part answers one question and is one entry in `PARTS`.
 */

export interface AuditJob {
  /** A station, or the name of a file. */
  id: string
  /** The save, unpacked. Without it, `id` is a station. */
  text?: string
  minutes: number
}

interface Part {
  title: string
  /** Gets the game as it starts. `watch` sees every market day. */
  start: (state: GameState) => {
    watch?: (state: GameState) => void
    read: (state: GameState, notes: readonly PassNote[], minutes: number) => string[]
  }
}

const seconds = (days: number): string => `${((days * TICKS_PER_DAY) / TICKS_PER_SECOND).toFixed(0)} s`
const getTraders = (state: GameState): StaffMember[] => state.staff.filter((member) => canDo(member, 'trade'))
const priceIn = (state: GameState, id: string): number => state.assets[id]?.price ?? 0
const getMedian = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0

/** What the one thing they studied came to. Money that is missing only counts if they were asked about nothing else. */
const getFinalSkip = ({ skips }: PassNote): SkipNote | undefined => skips.find(({ assetId }) => assetId !== null) ?? skips[0]

/** "opinion 80%, owned 20%", the largest first. */
function share(codes: readonly string[]): string {
  const counts = new Map<string, number>()
  for (const code of codes) counts.set(code, (counts.get(code) ?? 0) + 1)
  const sorted = [...counts].sort(([, a], [, b]) => b - a)
  return sorted.map(([code, count]) => `${code} ${percent(count / codes.length)}`).join(', ') || 'none'
}

/** Cash by the first thing that keeps it back. The parts add up to the cash. */
function splitCash(state: GameState, accountId: string) {
  const account = state.accounts[accountId]
  if (!account) return null
  const { kept, forDeals, cash } = getInvestable(state, account)
  // Each trader has a room of their own, and together they cannot use more than there is.
  const room = getTraders(state)
    .filter((trader) => trader.accountId === accountId)
    .reduce((sum, trader) => {
      const { limit, invested } = getTraderBudget(state, trader)
      return sum + Math.max(0, limit - invested)
    }, 0)
  const open = Math.min(cash, room)
  return { cash: Math.max(0, account.cash), kept, forDeals, open, beyond: cash - open }
}

const PARTS: readonly Part[] = [
  {
    title: 'Idle cash',
    start: () => {
      const days = new Map<string, NonNullable<ReturnType<typeof splitCash>>[]>()
      return {
        watch: (state) => {
          for (const id of Object.keys(state.accounts)) {
            const split = getTraders(state).some((trader) => trader.accountId === id) && splitCash(state, id)
            if (split) days.set(id, [...(days.get(id) ?? []), split])
          }
        },
        read: () =>
          [...days].map(([id, splits]) => {
            const mean = (key: keyof (typeof splits)[number]) => splits.reduce((sum, split) => sum + split[key], 0) / splits.length
            const cash = mean('cash')
            const part = (key: 'kept' | 'forDeals' | 'open' | 'beyond') => `${dollars(mean(key))} (${percent(cash > 0 ? mean(key) / cash : 0)})`
            return `${id}: ${dollars(cash)} cash on average. Reserve and savings list ${part('kept')}, dealmaker ${part('forDeals')}, more than the traders handle ${part('beyond')}, theirs to use but not used ${part('open')}`
          }),
      }
    },
  },
  {
    title: 'What traders do with their time, and why they leave things out',
    start: () => ({
      read: (state, notes) =>
        getTraders(state).flatMap((trader) => {
          const mine = notes.filter(({ traderId }) => traderId === trader.id)
          const searches = mine.filter(({ code }) => code === 'look' || code === 'nothing')
          const skips = searches.flatMap((note) => note.skips)
          const finals = mine.filter(({ code }) => ['traded', 'gone', 'dropped', 'refused'].includes(code))
          // Their opinion lasts for `OPINION_DAYS`, so looking again before that can hardly change it.
          const rejected = new Map<string, number>()
          let again = 0
          for (const final of finals) {
            const { code, tick } = final
            const skip = getFinalSkip(final)
            if (code !== 'dropped' || !skip?.assetId) continue
            const key = `${skip.side}:${skip.assetId}`
            if (tick - (rejected.get(key) ?? -Infinity) < OPINION_DAYS * TICKS_PER_DAY) again++
            rejected.set(key, tick)
          }
          const read = (side: 'buy' | 'sell') => share(skips.filter((skip) => skip.side === side).map(({ code }) => code))
          return [
            `${trader.archetypeId}, level ${trader.level}, ${trader.assignment.scope}${'sector' in trader.assignment ? ` ${trader.assignment.sector}` : ''}: days ${share(mine.map(({ code }) => code))}`,
            `  searches ${searches.length}, of them empty ${percent(searches.length > 0 ? searches.filter(({ code }) => code === 'nothing').length / searches.length : 0)}. Follows ${getWatchlist(state, trader).length} assets. Final looks: ${share(finals.map(({ code }) => code))}. ${percent(finals.length > 0 ? again / finals.length : 0)} were at something they had turned down within the last ${seconds(OPINION_DAYS)}`,
            `  final looks at a purchase: ${share(finals.flatMap((note) => getFinalSkip(note) ?? []).filter(({ side }) => side === 'buy').map(({ code }) => code))}`,
            `  buying: ${read('buy')}`,
            `  selling: ${read('sell')}`,
          ]
        }),
    }),
  },
  {
    title: 'Size of orders',
    start: () => ({
      read: (state, notes) =>
        getTraders(state).map((trader) => {
          const budget = getTraderBudget(state, trader)
          const buys = notes.filter(({ traderId, code, subject }) => traderId === trader.id && code === 'traded' && subject?.action === 'buy')
          const amounts = buys.map(({ amount }) => amount)
          const cuts = notes
            .filter(({ traderId, code }) => traderId === trader.id && code === 'look')
            .flatMap(({ skips }) => skips.filter(({ side, code }) => side === 'buy' && code === 'wanted'))
          const middle = getMedian(amounts)
          const part = getMedian(buys.map(({ amount, limit }) => (limit > 0 ? amount / limit : 0)))
          return `${trader.archetypeId}: handles ${dollars(budget.handles)}, limit ${dollars(budget.limit)}, invested ${dollars(budget.invested)}. ${buys.length} purchases, half of them below ${dollars(middle)} and below ${percent(part)} of what they might invest, ${amounts.filter((amount) => amount < 1_000).length} below $1,000. Wishes cut by: ${share(cuts.map(({ cut }) => cut ?? 'nothing'))}`
        }),
    }),
  },
  {
    title: 'Inverse funds',
    start: () => {
      let days = 0
      let held = 0
      return {
        watch: (state) => {
          days++
          const ids = getMarket(state).etfs.filter(({ inverse }) => inverse).map(({ id }) => id)
          if (state.desk.positions.some(({ assetId }) => ids.includes(assetId))) held++
        },
        read: (state, notes) => {
          const { etfs, stocks, byId } = getMarket(state)
          return etfs.filter(({ inverse }) => inverse).map((def) => {
            const sizes = def.constituents.map(({ assetId, weight }) => ({ assetId, size: weight * (priceIn(state, assetId) / (byId.get(assetId)?.basePrice ?? 1)) }))
            const total = sizes.reduce((sum, { size }) => sum + size, 0)
            const members = sizes.map(({ assetId, size }) => `${byId.get(assetId)?.ticker ?? `${assetId} (gone)`} ${percent(size / total)}`).join(', ')
            const skips = notes.flatMap((note) => note.skips).filter(({ assetId, side }) => assetId === def.id && side === 'buy')
            const reach = getTraders(state).filter(({ assignment }) => covers(assignment, def)).length
            return `${def.ticker}: against ${def.constituents.length} of ${stocks.length} stocks (${members}). ${reach} of ${getTraders(state).length} traders may follow it now, seen in ${skips.length} searches: ${share(skips.map(({ code }) => code))}. Held on ${percent(held / Math.max(1, days))} of the days`
          })
        },
      }
    },
  },
  {
    title: 'People who look for a job',
    start: (start) => {
      const seen = new Map(start.recruits.pool.map(({ person }) => [person.id, start.tick]))
      const sizes: number[] = []
      const stays: number[] = []
      const models = new Set(getApplicants(start).map(({ id }) => id))
      let changed = 0
      let pool = start.recruits.pool
      return {
        watch: (state) => {
          sizes.push(state.recruits.pool.length)
          for (const { person } of state.recruits.pool) if (!seen.has(person.id)) seen.set(person.id, state.tick)
          for (const { person, leavesTick } of pool) {
            if (!state.recruits.pool.some((other) => other.person.id === person.id) && seen.get(person.id) !== start.tick) stays.push((leavesTick - (seen.get(person.id) ?? 0)) / TICKS_PER_DAY)
          }
          pool = state.recruits.pool
          for (const { id } of getApplicants(state)) if (!models.has(id)) changed++, models.add(id)
        },
        read: (state, _notes, minutes) => {
          const came = state.recruits.nextNumber - start.recruits.nextNumber
          const waiting = findWaiting(state, state.staff.map(({ id }) => id))
          const kinds = new Set(state.recruits.pool.map(({ person }) => person.role)).size
          return [
            `recruits: ${(sizes.reduce((sum, size) => sum + size, 0) / Math.max(1, sizes.length)).toFixed(1)} there on average, ${kinds} jobs among the ${state.recruits.pool.length} now, ${came} came in ${minutes} minutes${stays.length > 0 ? `, and ${stays.length} of the new ones left after ${seconds(stays.reduce((sum, stay) => sum + stay, 0) / stays.length)} on average` : ''}`,
            `applicants: ${waiting.length} of ${getApplicants(state).length} models wait, ${changed} were replaced by somebody else`,
          ]
        },
      }
    },
  },
  {
    title: 'Pace of decisions',
    start: () => ({
      read: (state, notes, minutes) => [
        ...getTraders(state).map((trader) => {
          const mine = notes.filter(({ traderId }) => traderId === trader.id)
          const skill = getOwnSkill(trader)
          const program = getStudyTime(getProgramEffects(state, trader), getTraderBudget(state, trader))
          const per = (codes: readonly string[]) => (mine.filter(({ code }) => codes.includes(code)).length / minutes).toFixed(2)
          return `${trader.archetypeId}: a look takes ${seconds(getLookDays(trader, skill) * program)} (usual ${seconds(LOOK_DAYS)}, skill x${readCurve(LOOK_PATIENCE, skill).toFixed(2)}, perks x${getPersonModifiers(trader).lookMult.toFixed(2)}, program x${program.toFixed(2)}), an empty search ${seconds(getLookAgainDays(trader, skill, program))}. Per minute: ${per(['look', 'nothing'])} searches, ${per(['gone', 'dropped', 'refused', 'traded'])} decisions, ${per(['traded'])} trades`
        }),
        ...state.clients.jobs.map(({ staffId, typeId, startTick, endsTick }) => {
          const trader = state.staff.find(({ id }) => id === staffId)
          const days = (endsTick - startTick) / TICKS_PER_DAY
          return `client ${typeId}: ${seconds(days)} long${trader ? `, time for about ${Math.floor(days / getLookDays(trader, getOwnSkill(trader)))} full looks of their ${trader.archetypeId}` : ''}`
        }),
      ],
    }),
  },
]

export function runAudit({ id, text, minutes }: AuditJob): { id: string; text: string } {
  let state = text === undefined ? loadStation(id) : loadFixed(JSON.parse(text), 7)
  const parts = PARTS.map(({ title, start }) => ({ title, ...start(state) }))
  const notes: PassNote[] = []
  listenToPasses((note) => notes.push(note))
  const hours = state.tick / TICKS_PER_SECOND / 3600
  try {
    for (let i = 0; i < minutes * 60 * TICKS_PER_SECOND; i++) {
      state = runTick(state, TICK_DT)
      if (state.tick % TICKS_PER_DAY === 0) for (const { watch } of parts) watch?.(state)
    }
  } finally {
    listenToPasses(null)
  }
  const lines = parts.flatMap(({ title, read }) => ['', `### ${title}`, ...read(state, notes, minutes).map((line) => (line.startsWith('  ') ? `  - ${line.trim()}` : `- ${line}`))])
  return {
    id,
    text: [`## ${id}`, '', `${hours.toFixed(1)} hours old, ${state.macro.regimeId}, then ${minutes} minutes. A trade has to promise more than ${percent(DESK_HURDLE)}.`, ...lines].join('\n'),
  }
}
