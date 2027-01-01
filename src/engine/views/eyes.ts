import { getSkillCeiling } from '../mastery'
import { EYE_SETTLE_DAYS, MAX_SKILL, TICKS_PER_DAY } from '../../data/config'
import { EYE_LEVELS, EYE_SOURCES } from '../../data/eyes'
import { SECTORS } from '../../data/sectors'
import { CLUE_DEPTH } from '../../data/skillCurves'
import { SKILL_LABELS } from '../../data/staff'
import type { EyeField, EyeLevel, EyeRecord, EyeSource, GameState, StaffMember } from '../../types/game'
import { FIRM_ID } from '../accounts'
import { readCurve } from '../curve'
import { getCrowd, getEyeCosts, getEyeLevel, getNextEyeLevel, getOwnedEye, getVisibleStocks, isSettled } from '../eyes'
import { getTaughtSkill } from '../mistakes'
import { getClueSkill } from '../opinions'
import { covers, getEffectiveness } from '../staffMember'
import { canDo } from '../staffTasks'

/** Pictures from above: what the firm owns, what they show, and who can read them. */

export interface PictureView {
  id: string
  ticker: string
  name: string
  look: string
  tone: 'up' | 'down' | 'none'
}

export interface EyeReaderView {
  id: string
  name: string
  text: string
}

export interface EyeFieldView {
  sector: string
  /** Null once there is something to compare. */
  readyInDays: number | null
  /** The busiest first. Empty while there is nothing to compare. */
  pictures: PictureView[]
  readers: EyeReaderView[]
}

export interface EyeOptionView {
  sector: string
  companies: number
  /** Traders who could use pictures of it now. */
  traders: number
}

export interface EyeSourceView {
  id: string
  name: string
  description: string
  skill: string
  /** Null as long as the firm does not have it. */
  owned: { level: number; name: string; fields: EyeFieldView[]; free: number; costs: number; record: EyeRecord } | null
  /** Industries that it does not look at yet. */
  options: EyeOptionView[]
  /** Null at the top. */
  next: (EyeLevel & { level: number; canBuy: boolean }) | null
}

/** From which crowd on, as a log, a picture looks like this. The last look needs none. */
const LOOKS_FROM = [0.15, 0.05, -0.05, -0.15] as const
const TONES = ['up', 'up', 'none', 'down', 'down'] as const

/** How well somebody reads them, by how far they get behind the first thought. */
const READERS: readonly { from: number; text: string }[] = [
  { from: 0.8, text: 'asks what the price already knows' },
  { from: 0.5, text: 'often looks twice' },
  { from: 0.25, text: 'sometimes looks twice' },
  { from: 0, text: 'believes what it looks like' },
]

const getTraders = (state: GameState): StaffMember[] => state.staff.filter((member) => canDo(member, 'trade'))

function getPicture(state: GameState, { looks }: EyeSource, def: ReturnType<typeof getVisibleStocks>[number]) {
  const crowd = getCrowd(state, def)
  const at = LOOKS_FROM.findIndex((from) => crowd >= from)
  const index = at === -1 ? LOOKS_FROM.length : at
  return { crowd, view: { id: def.id, ticker: def.ticker, name: def.name, look: looks[index] ?? '', tone: TONES[index] ?? 'none' } }
}

function getReader(state: GameState, { id, skill }: EyeSource, trader: StaffMember): EyeReaderView {
  const own = Math.min(getSkillCeiling(trader), getClueSkill(trader, getEffectiveness(trader) * MAX_SKILL, skill))
  const depth = readCurve(CLUE_DEPTH, getTaughtSkill(state, trader.id, id, own))
  return { id: trader.id, name: trader.name, text: READERS.find(({ from }) => depth >= from)?.text ?? '' }
}

function getFieldView(state: GameState, source: EyeSource, field: EyeField): EyeFieldView {
  const { sector, sinceTick } = field
  const stocks = getVisibleStocks(state, source, sector)
  const isReady = isSettled(field, state.tick)
  return {
    sector,
    readyInDays: isReady ? null : Math.ceil(EYE_SETTLE_DAYS - (state.tick - sinceTick) / TICKS_PER_DAY),
    pictures: isReady
      ? stocks.map((def) => getPicture(state, source, def)).sort((a, b) => b.crowd - a.crowd).map(({ view }) => view)
      : [],
    readers: getTraders(state)
      .filter(({ assignment }) => stocks.some((def) => covers(assignment, def)))
      .map((trader) => getReader(state, source, trader)),
  }
}

function getSourceView(state: GameState, source: EyeSource): EyeSourceView {
  const eye = getOwnedEye(state, source.id)
  const next = getNextEyeLevel(state, source.id)
  const watched = new Set(eye?.fields.map(({ sector }) => sector))
  return {
    id: source.id,
    name: source.name,
    description: source.description,
    skill: SKILL_LABELS[source.skill],
    owned: eye
      ? {
          level: eye.level,
          name: getEyeLevel(eye).name,
          fields: eye.fields.map((field) => getFieldView(state, source, field)),
          free: Math.max(0, getEyeLevel(eye).fields - eye.fields.length),
          costs: getEyeCosts(state, source.id),
          record: eye.record,
        }
      : null,
    options: SECTORS.filter(({ id }) => !watched.has(id)).flatMap(({ id: sector }) => {
      const stocks = getVisibleStocks(state, source, sector)
      if (stocks.length === 0) return []
      const traders = getTraders(state).filter(({ assignment }) => stocks.some((def) => covers(assignment, def))).length
      return [{ sector, companies: stocks.length, traders }]
    }),
    next: next && { ...next, level: EYE_LEVELS.indexOf(next) + 1, canBuy: (state.accounts[FIRM_ID]?.cash ?? 0) >= next.cost },
  }
}

export const getEyesView = (state: GameState): EyeSourceView[] => EYE_SOURCES.map((source) => getSourceView(state, source))
