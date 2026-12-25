import { EYE_LEVELS } from '../../data/eyes'
import { SECTORS } from '../../data/sectors'
import type { EyeField, EyesState } from '../../types/game'
import { isRecord, toNumber, toRecord } from './raw'

/** Pictures from above. A source that is gone from the game stays in the save and does nothing. */
export function hydrateEyes(raw: unknown, tick: number): EyesState {
  const eyes: EyesState = {}
  for (const [id, saved] of Object.entries(toRecord(raw))) {
    if (!isRecord(saved)) continue
    const level = Math.min(EYE_LEVELS.length, Math.floor(toNumber(saved.level, 0, 0)))
    if (level < 1) continue
    const known = new Set<string>()
    const fields = (Array.isArray(saved.fields) ? saved.fields : []).flatMap((entry): EyeField[] => {
      const { sector, sinceTick } = toRecord(entry)
      if (typeof sector !== 'string' || known.has(sector) || !SECTORS.some((other) => other.id === sector)) return []
      known.add(sector)
      return [{ sector, sinceTick: Math.min(tick, toNumber(sinceTick, tick)) }]
    })
    const { trades, good, money, paid } = toRecord(saved.record)
    eyes[id] = {
      level,
      fields: fields.slice(0, EYE_LEVELS[level - 1]?.fields),
      record: { trades: toNumber(trades, 0, 0), good: toNumber(good, 0, 0), money: toNumber(money, 0), paid: toNumber(paid, 0, 0) },
    }
  }
  return eyes
}
