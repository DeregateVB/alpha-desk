import type { BuildInfo } from '../../buildInfo'
import { getReleases } from '../changelog'
import { Dialog } from './Dialog'

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** What changed in each version, the newest first. */
export function ChangelogWindow({ facts, onClose }: { facts: BuildInfo; onClose: () => void }) {
  return (
    <Dialog title="What’s new" onClose={onClose}>
      {facts.version && (
        <p className="mb-5 text-muted">
          You play version {facts.version}. Versions without a change that you would notice are left out.
        </p>
      )}
      <ol className="space-y-5">
        {getReleases(facts).map(({ version, date, changes }) => (
          <li key={version ?? 'next'}>
            <h3 className="mb-1 flex flex-wrap items-baseline gap-x-3 text-xs text-muted">
              <span className="font-semibold text-amber">{version === null ? 'Newest changes' : `Version 0.${version}`}</span>
              {date && <span>{DATE.format(new Date(date))}</span>}
              {`0.${version}` === facts.version && <span className="text-up">Your version</span>}
            </h3>
            {changes.map(({ title, points }) => (
              <div key={title} className="mt-1">
                <p className="font-semibold">{title}</p>
                {points.length > 0 && (
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">
                    {points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </li>
        ))}
      </ol>
    </Dialog>
  )
}
