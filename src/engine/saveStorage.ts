/** Where saves are kept. Both may throw, for example when there is no room. */
export interface SaveStorage {
  /** Null when there is no such save. */
  read(key: string): string | null
  write(key: string, text: string): void
}

declare global {
  interface Window {
    /** Only there in the desktop app. See `desktop/preload.cjs`. */
    alphaDeskApp?: { saves: SaveStorage }
  }
}

const browserStorage: SaveStorage = {
  read: (key) => localStorage.getItem(key),
  write: (key, text) => localStorage.setItem(key, text),
}

/** The desktop app keeps saves as files, which have no size limit. A browser has about 5 MB. */
export const saveStorage: SaveStorage =
  (typeof window === 'undefined' ? undefined : window.alphaDeskApp?.saves) ?? browserStorage
