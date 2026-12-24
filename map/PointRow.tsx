import { Fragment } from 'react'
import type { ShownNode } from './filter'
import type { MapNode } from './map'
import { REVIEW_KINDS, STATES } from './states'
import type { Review } from './types'

interface PointRowProps {
  node: ShownNode
  open: ReadonlySet<string>
  /** Shows everything below, because a filter picked it. */
  showAll: boolean
  /** The number in the address. */
  target: string
  numbers: ReadonlySet<string>
  onToggle: (no: string) => void
}

/** One point with everything below it. */
export function PointRow(props: PointRowProps) {
  const { node, open, showAll, target, numbers, onToggle } = props
  const { no, name, is, wish, review, text, children, isFit } = node
  const isOpen = open.has(no)
  const { sign, label, text: color } = STATES[is]
  const depth = no.split('.').length
  return (
    <li id={no} className={target === no ? 'rounded bg-raised' : undefined}>
      <div className={`flex items-baseline gap-2 ${isFit ? '' : 'opacity-60'}`}>
        <span className={color}>
          <span aria-hidden>{sign}</span>
          <span className="sr-only">{label}</span>
        </span>
        <a href={`#${no}`} className="shrink-0 py-2 text-xs text-muted hover:text-text">{no}</a>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => onToggle(no)}
          className={`min-w-0 flex-1 py-2 text-left hover:text-amber ${
            depth === 1 ? 'text-lg font-semibold' : depth === 2 ? 'font-semibold' : 'text-sm'
          }`}
        >
          {name}
          {wish && <span aria-label="Peter asked for it" className="ml-2 text-xs">★</span>}
          {review && <span aria-label={REVIEW_KINDS[review.kind]} className="ml-2 text-xs text-down">▲</span>}
          {children.length > 0 && !isOpen && <span className="ml-2 text-xs text-muted">+{children.length}</span>}
        </button>
      </div>
      {isOpen && (
        <div className="pb-2 pl-6 text-sm text-muted">
          <p><Linked text={text} numbers={numbers} /></p>
          {depth > 1 && (
            <p className={`mt-1 text-xs ${color}`}>
              {label}
              {wish ? ', Peter asked for it' : is === 'game' ? '' : ', proposed by Claude'}
            </p>
          )}
          {review && <ReviewBox review={review} numbers={numbers} />}
          <Entries node={node} />
        </div>
      )}
      {children.length > 0 && (isOpen || showAll) && (
        <ul className={depth === 1 ? '' : 'ml-1.5 border-l border-line pl-2.5'}>
          {children.map((child) => <PointRow key={child.no} {...props} node={child} />)}
        </ul>
      )}
    </li>
  )
}

/** Everything that the game has of this kind, such as all items. */
function Entries({ node: { no, entries } }: { node: MapNode }) {
  if (entries.length === 0) return null
  return (
    <details className="mt-2">
      <summary className="cursor-pointer py-1 text-text">All {entries.length} in the game</summary>
      <ul className="mt-1 space-y-1.5 text-xs">
        {entries.map(({ name, text }, index) => (
          <li key={`${no}-${index}`}>
            <span className="text-text">{name}</span>
            {text && <span className="block">{text}</span>}
          </li>
        ))}
      </ul>
    </details>
  )
}

export function ReviewBox({ review, numbers }: { review: Review; numbers: ReadonlySet<string> }) {
  return (
    <div className="mt-2 rounded border border-line bg-ink p-3 text-sm text-text">
      <p className="text-xs text-down"><span aria-hidden>▲</span> {REVIEW_KINDS[review.kind]}</p>
      <p className="mt-1"><Linked text={review.why} numbers={numbers} /></p>
      <p className="mt-2 text-muted">
        <span className="text-up">Suggestion:</span> <Linked text={review.fix} numbers={numbers} />
      </p>
    </div>
  )
}

/** A text in which the numbers of other points are links. */
function Linked({ text, numbers }: { text: string; numbers: ReadonlySet<string> }) {
  return text.split(/(\d+(?:\.\d+)+)/).map((part, index) =>
    index % 2 === 1 && numbers.has(part) ? (
      <a key={index} href={`#${part}`} className="text-amber underline underline-offset-2">{part}</a>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  )
}
