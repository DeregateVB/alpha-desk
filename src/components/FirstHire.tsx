import { hireStaff } from '../engine/actions'
import { getFirstHireView } from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import { formatMinuteRate, formatWholeMoney, PER } from './format'
import { Potential } from './Potential'
import { SkillBars } from './SkillBars'
import { Sprite } from './Sprite'
import { Traits } from './Traits'

/** On the first tab while nobody works for the firm, because then nothing happens at all. */
export function FirstHire({ snapshot }: { snapshot: GameSnapshot }) {
  const view = getFirstHireView(snapshot.state)
  if (!view) return null
  return (
    <section
      aria-labelledby="first-hire"
      className="mb-5 rounded border border-amber bg-panel p-4 text-sm"
    >
      <h2 id="first-hire" className="text-lg font-semibold">Who gets the desk?</h2>
      <p className="mt-1 max-w-prose text-xs text-muted">
        Your firm does not trade by itself. The people who work for it do, and they decide on
        their own what to buy and sell. These three would start right away. They will make
        mistakes, and learn from them.
        {view.sharesWorth >= 1 &&
          ` Shares worth ${formatWholeMoney(view.sharesWorth)} wait for somebody to look after them.`}
      </p>
      <ul className="mt-4 grid gap-4 md:grid-cols-3">
        {view.interns.map((intern) => (
          <li key={intern.id} className="flex flex-col rounded border border-line bg-raised p-4">
            <div className="flex items-center gap-3">
              <Sprite id={intern.spriteId} size={48} />
              <div>
                <h3 className="font-semibold">{intern.name}</h3>
                <div className="text-xs text-muted tabular-nums">
                  {intern.title}, {formatMinuteRate(intern.salaryPerMinute)} {PER}
                </div>
              </div>
            </div>
            <p className="mt-3 grow text-xs">{intern.story}</p>
            <SkillBars skills={intern.skills} />
            <Traits traits={intern.traits} />
            <Potential guess={intern.potential} />
            <button
              type="button"
              onClick={() => gameStore.dispatch((s) => hireStaff(s, intern.id))}
              className="mt-4 rounded border border-amber px-3 py-2 text-xs text-amber hover:bg-panel"
            >
              Give {intern.name.split(' ')[0]} the desk
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
