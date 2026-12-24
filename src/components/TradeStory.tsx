import { STORY_DAYS, type StoryLine, type StoryPart, type TradeStory as Story } from '../engine/tradeStory'
import { formatDays, formatPercent, formatSigned } from './format'

/** What a trader saw, expected and got wrong. */
export function TradeStory({ story: { verdict, chapters } }: { story: Story }) {
  return (
    <div className="mt-1 flex max-w-md flex-col gap-1 whitespace-normal tabular-nums">
      {verdict && <p className="text-amber">{verdict}</p>}
      {chapters.map(({ title, lines }) => (
        <div key={title}>
          <h4 className="text-text">{title}</h4>
          <StoryLines lines={lines} />
        </div>
      ))}
      <p className="text-muted">Moves are over the next {formatDays(STORY_DAYS)}.</p>
    </div>
  )
}

export function StoryLines({ lines }: { lines: readonly StoryLine[] }) {
  return (
    <dl className="text-muted">
      {lines.map(({ label, parts }) => (
        <div key={label}>
          <dt className="inline">{label}: </dt>
          <dd className="inline">
            {parts.map((part, i) => (
              <span key={part.text}>
                {i > 0 && ', '}
                <Part {...part} />
              </span>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Part({ text, change }: StoryPart) {
  if (change === null) return text
  const move = formatSigned(change, (value) => formatPercent(value, 1))
  return (
    <>
      {text} <span className={move.className}>{move.text}</span>
    </>
  )
}
