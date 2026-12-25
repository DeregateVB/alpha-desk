import { useSyncExternalStore } from 'react'

/**
 * How large numbers are written. Only for the eyes, so it stays on this device and is no part of
 * a save. A new style is one entry in `NUMBER_STYLES`.
 */

const digits = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

/** Each is a thousand times the one before, from a thousand on. */
const STEPS: readonly [short: string, word: string][] = [
  ['K', 'thousand'],
  ['M', 'million'],
  ['B', 'billion'],
  ['T', 'trillion'],
  ['Qa', 'quadrillion'],
  ['Qi', 'quintillion'],
  ['Sx', 'sextillion'],
  ['Sp', 'septillion'],
  ['Oc', 'octillion'],
  ['No', 'nonillion'],
  ['Dc', 'decillion'],
]

function inSteps(value: number, name: (step: readonly [string, string]) => string): string {
  let at = Math.floor(Math.log10(value) / 3 + 1e-9)
  // 999,999 thousand would be written as 1,000 K.
  if (Number((value / 1000 ** at).toFixed(2)) >= 1000) at += 1
  const step = STEPS[at - 1]
  // Past the last name nobody would know the word anyway.
  return step ? digits.format(value / 1000 ** at) + name(step) : inPowers(value)
}

function inPowers(value: number): string {
  const [amount = '0', power = '0'] = value.toExponential(2).split('e')
  return `${Number(amount)}e${Number(power)}`
}

export const NUMBER_STYLES = [
  { id: 'short', label: 'Letters', write: (value: number) => inSteps(value, ([short]) => short) },
  { id: 'words', label: 'Words', write: (value: number) => inSteps(value, ([, word]) => ` ${word}`) },
  { id: 'powers', label: 'Powers of ten', write: inPowers },
] as const

export type NumberStyleId = (typeof NUMBER_STYLES)[number]['id']

const KEY = 'alpha-desk:view:numbers'
const listeners = new Set<() => void>()
const find = (id: unknown) => NUMBER_STYLES.find((style) => style.id === id) ?? NUMBER_STYLES[0]

function readKept(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    // No storage here, such as in a test or a private window.
    return null
  }
}

let current = find(readKept())

export function setNumberStyle(id: NumberStyleId): void {
  current = find(id)
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // Without room it is only forgotten after this visit.
  }
  for (const listener of listeners) listener()
}

/** For the whole page once, so that every number changes at the same time. */
export const useNumberStyle = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    () => current,
  )

/** A large amount without its sign. */
export const writeLarge = (value: number): string => current.write(Math.abs(value))
