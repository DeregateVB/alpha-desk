import { useState, type CSSProperties } from 'react'
import { SPRITES_BY_ID } from '../data/sprites'
import type { SpriteFallback, SpriteSource, SpriteStateKey } from '../types/sprites'

interface SpriteProps {
  id: string
  state?: SpriteStateKey
  /** Width and height in CSS pixels. */
  size?: number
}

type LoadStatus = 'loading' | 'loaded' | 'missing'

/** Remembers results, so remounting neither flickers nor asks again. */
const loadCache = new Map<string, LoadStatus>()

const UNKNOWN: SpriteFallback = { text: '?', color: 'var(--color-muted)' }

export function Sprite({ id, state = 'idle', size = 32 }: SpriteProps) {
  const sprite = SPRITES_BY_ID.get(id)
  if (!sprite) return <Badge fallback={UNKNOWN} label={id} size={size} />
  const source = sprite.states[state] ?? sprite.states.idle
  return (
    <SpriteImage
      key={source.src}
      source={source}
      alt={sprite.alt}
      fallback={sprite.fallback}
      pixelated={sprite.pixelated}
      size={size}
    />
  )
}

interface SpriteImageProps {
  source: SpriteSource
  alt: string
  fallback: SpriteFallback
  pixelated: boolean
  size: number
}

function SpriteImage({ source, alt, fallback, pixelated, size }: SpriteImageProps) {
  const url = import.meta.env.BASE_URL + source.src
  const [status, setStatus] = useState<LoadStatus>(() => loadCache.get(url) ?? 'loading')
  const settle = (next: LoadStatus) => {
    loadCache.set(url, next)
    setStatus(next)
  }

  const imageRendering = pixelated ? 'pixelated' : 'auto'

  if (status === 'loaded' && source.sheet) {
    const { frameWidth, frameHeight, frameCount, fps } = source.sheet
    const scale = size / Math.max(frameWidth, frameHeight)
    const width = frameWidth * scale
    const height = frameHeight * scale
    const style: CSSProperties & Record<'--sprite-strip-end', string> = {
      width,
      height,
      imageRendering,
      backgroundImage: `url("${url}")`,
      backgroundSize: `${width * frameCount}px ${height}px`,
      animation: `sprite-strip ${frameCount / fps}s steps(${frameCount}) infinite`,
      '--sprite-strip-end': `${-width * frameCount}px`,
    }
    return (
      <span className="inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
        <span role="img" aria-label={alt} className="sprite-strip block" style={style} />
      </span>
    )
  }

  // The badge shows until the image has loaded, and stays if it is missing.
  return (
    <>
      {status !== 'loaded' && <Badge fallback={fallback} label={alt} size={size} />}
      {status !== 'missing' && (
        <img
          src={url}
          alt={alt}
          hidden={status === 'loading'}
          width={size}
          height={size}
          onLoad={() => settle('loaded')}
          onError={() => settle('missing')}
          className="shrink-0 object-contain"
          style={{ width: size, height: size, imageRendering }}
        />
      )}
    </>
  )
}

function Badge({ fallback, label, size }: { fallback: SpriteFallback; label: string; size: number }) {
  return (
    <span
      role="img"
      aria-label={label}
      className="inline-flex shrink-0 items-center justify-center rounded border border-line bg-raised font-semibold select-none"
      style={{ width: size, height: size, color: fallback.color, fontSize: size * 0.36 }}
    >
      {fallback.iconPath ? (
        <svg
          viewBox="0 0 24 24"
          width={size * 0.6}
          height={size * 0.6}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinejoin="round"
          strokeLinecap="round"
          aria-hidden
        >
          <path d={fallback.iconPath} />
        </svg>
      ) : (
        fallback.text
      )}
    </span>
  )
}
