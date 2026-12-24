import { TICKS_PER_SECOND } from '../data/config'
import { minuteToRate } from '../engine/realTime'
import type { StatUnit, StatView } from '../engine/stats'
import { formatDays, formatMinuteRate, formatMoney, formatPercent, formatRate, formatShareRate, PER } from './format'

/** How the values of `stats.ts` are written, on the page and in the skill tree. */

const FORMATS: Readonly<Record<StatUnit, (value: number) => string>> = {
  skill: (value) => value.toFixed(1),
  share: (value) => formatPercent(value, value < 0.1 ? 1 : 0),
  change: (value) => formatPercent(value, 1),
  times: (value) => `${value.toFixed(2)}×`,
  money: formatMoney,
  wage: (value) => `${formatMinuteRate(value)} ${PER}`,
  annual: (value) => `${formatRate(value)} ${PER}`,
  growth: (value) => `${formatShareRate(value, 1)} ${PER}`,
  days: formatDays,
  count: (value) => value.toFixed(1),
  xp: (perSecond) => `${minuteToRate(perSecond * 60).toFixed(1)} ${PER}`,
  ticks: (value) => `${(value / TICKS_PER_SECOND).toFixed(1)} s`,
}

/** With a sign. A bonus is a change already, so its value has one too. */
export const formatStatChange = (unit: StatUnit, value: number): string =>
  `${value < 0 ? '−' : '+'}${FORMATS[unit](Math.abs(value))}`

export const formatStat = ({ unit, group, value }: Pick<StatView, 'unit' | 'group' | 'value'>): string =>
  group === 'firm' ? formatStatChange(unit, value) : FORMATS[unit](value)
