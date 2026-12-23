import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getTopic, type TopicId } from '../help'

const TARGETS = '[data-topic], [data-hint]'
const TOOLTIP_ID = 'hint'
/** Milliseconds. Leaving takes a moment, so that the pointer can move onto the hint. */
const SHOW_DELAY = 250
const HIDE_DELAY = 200
const LONG_PRESS = 450
/** Pixels that a finger may move before it counts as scrolling. */
const TAP_RANGE = 10
const GAP = 8

interface Shown {
  target: HTMLElement
  byTouch: boolean
}

const findTarget = (node: EventTarget | null): HTMLElement | null =>
  node instanceof Element ? node.closest<HTMLElement>(TARGETS) : null

/** A tap on these does something else, so their hint needs a long press. */
const hasOwnTap = (target: HTMLElement): boolean =>
  !target.dataset.topic && target.closest('button:not(:disabled), a, input, select, label, summary') !== null

interface HintLayerProps {
  /** Missing where the wiki cannot be opened. */
  onOpenTopic?: (id: TopicId) => void
}

/**
 * Shows the hint of whatever the player points at, for the whole page. Anything with
 * `<Term>` or `hint()` has one. By mouse it shows on hover, by keyboard on focus, and by
 * touch on a tap, or on a long press if a tap already does something.
 */
export function HintLayer({ onOpenTopic }: HintLayerProps) {
  const [shown, setShown] = useState<Shown | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const open = useRef(onOpenTopic)
  useEffect(() => {
    open.current = onOpenTopic
  })

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let press: { target: HTMLElement; x: number; y: number; isLong: boolean } | null = null
    let current: HTMLElement | null = null
    let lastPointer = 'mouse'
    let swallowClick = false

    const later = (action: () => void, delay: number) => {
      clearTimeout(timer)
      timer = setTimeout(action, delay)
    }
    const show = (target: HTMLElement | null, byTouch = false) => {
      clearTimeout(timer)
      current?.removeAttribute('aria-describedby')
      current = target
      // `hint()` already describes its element to screen readers.
      if (target?.dataset.topic) target.setAttribute('aria-describedby', TOOLTIP_ID)
      setShown(target && { target, byTouch })
    }
    const isInBox = (node: EventTarget | null) => node instanceof Node && !!box.current?.contains(node)

    const listeners: { [K in keyof DocumentEventMap]?: (event: DocumentEventMap[K]) => void } = {
      pointerover: ({ target, pointerType }) => {
        if (pointerType === 'touch') return
        const next = findTarget(target)
        if (isInBox(target) || (next && next === current)) clearTimeout(timer)
        else if (next) later(() => show(next), current ? 0 : SHOW_DELAY)
        else later(() => show(null), HIDE_DELAY)
      },
      pointerdown: ({ target, pointerType, clientX: x, clientY: y }) => {
        lastPointer = pointerType
        swallowClick = false
        if (pointerType !== 'touch' || isInBox(target)) return
        const next = findTarget(target)
        if (!next) return show(null)
        const started = { target: next, x, y, isLong: false }
        press = started
        later(() => {
          started.isLong = true
          show(next, true)
        }, LONG_PRESS)
      },
      pointermove: ({ clientX, clientY }) => {
        if (!press || press.isLong || Math.hypot(clientX - press.x, clientY - press.y) < TAP_RANGE) return
        clearTimeout(timer)
        press = null
      },
      pointerup: () => {
        if (!press) return
        const { target, isLong } = press
        press = null
        if (isLong) {
          swallowClick = true
          return
        }
        clearTimeout(timer)
        if (hasOwnTap(target)) show(null)
        else show(target === current ? null : target, true)
      },
      pointercancel: () => {
        if (press && !press.isLong) clearTimeout(timer)
        press = null
      },
      click: (event) => {
        if (swallowClick) {
          swallowClick = false
          event.preventDefault()
          event.stopPropagation()
          return
        }
        const topicId = findTarget(event.target)?.dataset.topic
        const isTap = lastPointer === 'touch' && event.detail > 0
        if (!topicId || isTap || !open.current) return
        show(null)
        open.current(topicId as TopicId)
      },
      contextmenu: (event) => {
        if (lastPointer === 'touch' && findTarget(event.target)) event.preventDefault()
      },
      focusin: ({ target }) => {
        const next = findTarget(target)
        if (next?.matches(':focus-visible')) show(next)
      },
      focusout: ({ target, relatedTarget }) => {
        if (target === current && !isInBox(relatedTarget)) show(null)
      },
      keydown: ({ key }) => {
        lastPointer = 'keyboard'
        if (key === 'Escape') show(null)
      },
      scroll: () => {
        if (current) show(null)
      },
    }
    const entries = Object.entries(listeners) as [string, EventListener][]
    for (const [name, listener] of entries) document.addEventListener(name, listener, true)
    // What the hint belongs to can go away at any time, because the game goes on.
    const check = setInterval(() => {
      if (current && !(current.isConnected && current.matches(TARGETS))) show(null)
    }, 500)
    return () => {
      clearTimeout(timer)
      clearInterval(check)
      for (const [name, listener] of entries) document.removeEventListener(name, listener, true)
    }
  }, [])

  useLayoutEffect(() => {
    const element = box.current
    if (!shown || !element) return
    const at = shown.target.getBoundingClientRect()
    const { width, height } = element.getBoundingClientRect()
    const page = document.documentElement
    const fitsBelow = at.bottom + GAP + height <= page.clientHeight
    const top = fitsBelow ? at.bottom + GAP : Math.max(GAP, at.top - GAP - height)
    const left = Math.max(GAP, Math.min(at.left, page.clientWidth - width - GAP))
    element.style.top = `${top}px`
    element.style.left = `${left}px`
  }, [shown])

  if (!shown) return null
  const { target, byTouch } = shown
  const topic = getTopic(target.dataset.topic ?? '')
  const text = topic?.short ?? target.dataset.hint
  if (!text) return null
  return (
    <div
      ref={box}
      id={TOOLTIP_ID}
      role="tooltip"
      className="fixed z-50 w-max max-w-[min(20rem,calc(100vw-1rem))] rounded border border-muted bg-raised px-3 py-2 text-xs leading-relaxed text-text shadow-lg shadow-ink"
    >
      {topic && <p className="font-semibold text-amber">{topic.title}</p>}
      <p>{text}</p>
      {topic && onOpenTopic && (byTouch ? (
        <button
          type="button"
          className="mt-1 py-1 text-amber underline"
          onClick={() => {
            setShown(null)
            onOpenTopic(topic.id)
          }}
        >
          Read more
        </button>
      ) : (
        <p className="mt-1 text-muted">Click to read more</p>
      ))}
    </div>
  )
}
