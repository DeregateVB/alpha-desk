import { RIVAL_STANCES, type RivalStanceId } from '../../data/rivalStances'
import { TEAM_LOG_LENGTH } from '../../data/config'
import { RIVAL_EVENTS } from '../../data/rivals'
import type { GameState, JobHunter, Rival, RivalEvent, RivalEventKind, RivalMoment, RivalsState, RivalTie, StaffMember } from '../../types/game'
import { takeFirm } from '../rivalFirm'
import { createRival, createRivals } from '../rivals'
import { complete, isRecord, toNumber, toRecord, type RawRecord } from './raw'

/** Rival firms, and people between two jobs. */

const toList = (raw: unknown): unknown[] => (Array.isArray(raw) ? raw : [])
const isTie = (value: unknown): value is RivalTie => value === 'turnedDown' || value === 'worked'

function hydrateEvent(raw: unknown): RivalEvent[] {
  const { tick, kind, name, other, reason } = toRecord(raw)
  if (typeof kind !== 'string' || !Object.hasOwn(RIVAL_EVENTS, kind) || typeof name !== 'string') return []
  return [complete<RivalEvent>({
    tick: toNumber(tick, 0, 0),
    kind: kind as RivalEventKind,
    name,
    other: typeof other === 'string' ? other : undefined,
    reason: typeof reason === 'string' ? reason : undefined,
  })]
}

const isStance = (value: unknown): value is RivalStanceId => typeof value === 'string' && Object.hasOwn(RIVAL_STANCES, value)

/**
 * `hydrateGame` reads a whole game, and so a rival's firm too: it is put where the firm of the
 * player is. So a slice needs no second way to be read. A save from before rivals gets a new firm.
 */
export function hydrateRivals(
  save: RawRecord,
  tick: number,
  seed: number,
  hydrateGame: (save: RawRecord) => GameState,
  readStaff: (raw: unknown) => StaffMember[],
): RivalsState {
  const fresh = createRivals(seed, tick)
  if (!isRecord(save.rivals)) return fresh
  const saved = save.rivals
  const list = new Map<number, Rival>()
  for (const entry of toList(saved.list).map(toRecord)) {
    const id = Math.floor(toNumber(entry.id, 0, 0))
    if (id < 1 || !isRecord(entry.firm)) continue
    const usual = createRival(seed, id, Math.min(tick, toNumber(entry.openedTick, tick, 0)))
    const firm = takeFirm(hydrateGame({ ...save, ...entry.firm, rivals: undefined }))
    const here = new Set(firm.staff.map((member) => member.id))
    list.set(id, {
      ...usual,
      name: typeof entry.name === 'string' ? entry.name : usual.name,
      founderName: typeof entry.founderName === 'string' ? entry.founderName : usual.founderName,
      nextTick: toNumber(entry.nextTick, tick, 0),
      ...(isStance(entry.stance) && { stance: entry.stance }),
      firm,
      best: toNumber(entry.best, firm.accounts.firm.cash, 0),
      paidToFounder: toNumber(entry.paidToFounder, 0, 0),
      ties: Object.fromEntries(Object.entries(toRecord(entry.ties)).filter((tie): tie is [string, RivalTie] => here.has(tie[0]) && isTie(tie[1]))),
      asked: Object.fromEntries(Object.entries(toRecord(entry.asked)).flatMap(([who, until]) => (here.has(who) && typeof until === 'number' && until > tick ? [[who, until]] : []))),
      starIds: toList(entry.starIds).filter((star): star is string => typeof star === 'string'),
      history: toList(entry.history).map(toRecord).map((moment): RivalMoment => ({
        tick: toNumber(moment.tick, 0, 0),
        worth: toNumber(moment.worth, 0),
        players: toNumber(moment.players, 0),
      })),
      log: toList(entry.log).flatMap(hydrateEvent).slice(0, TEAM_LOG_LENGTH),
    })
  }
  const lastId = Math.max(0, ...list.keys())
  return {
    rngState: toNumber(saved.rngState, fresh.rngState) >>> 0,
    // Without the counter, the tick is a number that nobody can have reached.
    nextId: Math.floor(Math.max(lastId + 1, toNumber(saved.nextId, tick + 1, 1))),
    list: [...list.values()],
    nextOpeningTick: toNumber(saved.nextOpeningTick, 0, 0),
    hunters: toList(saved.hunters).map(toRecord).flatMap((entry): JobHunter[] => {
      const [member] = readStaff([entry.member])
      if (!member) return []
      return [{ member, hireCost: toNumber(entry.hireCost, 0, 0), ...(isTie(entry.tie) && { tie: entry.tie }), untilTick: toNumber(entry.untilTick, tick, 0) }]
    }),
  }
}
