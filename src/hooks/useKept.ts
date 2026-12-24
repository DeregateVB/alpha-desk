import { useState } from 'react'

const PREFIX = 'alpha-desk:view:'

function read<T>(key: string, start: T): T {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null')
    // Another version may have kept something else here.
    if (typeof saved !== typeof start || saved === null) return start
    return typeof start === 'object' ? { ...start, ...(saved as T) } : (saved as T)
  } catch {
    return start
  }
}

/**
 * Like `useState`, but it stays for the next visit on this device. Only for how a screen looks,
 * such as filters and what is folded up. Whatever changes the game belongs in the save.
 */
export function useKept<T extends string | number | boolean | object>(key: string, start: T) {
  const [value, setValue] = useState(() => read(key, start))
  const keep = (next: T) => {
    setValue(next)
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(next))
    } catch {
      // Without room it is only forgotten after this visit.
    }
  }
  return [value, keep] as const
}
