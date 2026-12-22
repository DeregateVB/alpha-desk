export type SpriteStateKey = 'idle' | 'active' | 'stressed'
export type SpriteCategory = 'offices' | 'staff' | 'equipment' | 'assets'

/** One horizontal strip of equally sized frames, read left to right. */
export interface SpriteSheetMeta {
  frameWidth: number
  frameHeight: number
  frameCount: number
  fps: number
}

export interface SpriteSource {
  /** Path relative to `public/`, without a leading slash. */
  src: string
  /** Leave out for a static image. */
  sheet?: SpriteSheetMeta
}

export interface SpriteFallback {
  /** One to four characters, shown when there is no `iconPath`. */
  text: string
  /** Optional SVG path data, drawn as a stroke in a 24x24 viewBox. */
  iconPath?: string
  /** Any CSS colour. */
  color: string
}

export interface SpriteDefinition {
  id: string
  category: SpriteCategory
  alt: string
  /** `idle` is required. A missing state falls back to it. */
  states: { idle: SpriteSource } & Partial<Record<SpriteStateKey, SpriteSource>>
  fallback: SpriteFallback
  /** true = hard pixel edges when scaled. */
  pixelated: boolean
}
