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
        their own what to buy and sell. Pick a person. They all start right away, make mistakes,
        and learn from them. Later they can be promoted to a way of trading of their own.
        {view.sharesWorth >= 1 &&
          ` Shares worth ${formatWholeMoney(view.sharesWorth)} wait for somebody to look after them.`}
      </p>
      {/* On a phone the second kind is far below the first, so nobody should miss it. */}
      <div hidden={view.types.length < 2} className="mt-3 flex gap-2 text-xs lg:hidden">
        {view.types.map(({ id, heading }) => (
          <a key={id} href={`#first-${id}`} className="grow rounded border border-line px-3 py-2 text-center text-amber">
            {heading} ↓
          </a>
        ))}
      </div>
      <div className={`mt-4 grid gap-6 ${view.types.length > 1 ? 'lg:grid-cols-2' : ''}`}>
        {view.types.map((type) => (
          <section key={type.id} aria-labelledby={`first-${type.id}`} className="flex flex-col">
            <h3 id={`first-${type.id}`} className="scroll-mt-40 font-semibold text-amber">{type.heading}</h3>
            <p className="mt-1 text-xs">{type.text}</p>
            <ul className={`mt-3 grid grow gap-3 sm:grid-cols-2 ${view.types.length > 1 ? '' : 'lg:grid-cols-4'}`}>
              {type.people.map((intern) => (
                <li key={intern.id} className="flex flex-col rounded border border-line bg-raised p-4">
                  <div className="flex items-center gap-3">
                    <Sprite id={intern.spriteId} size={48} />
                    <div>
                      <h4 className="font-semibold">{intern.name}</h4>
                      <div className="text-xs text-muted tabular-nums">
                        {intern.title}, {formatMinuteRate(intern.salaryPerMinute)} {PER}
                      </div>
                    </div>
                  </div>
                  <p className="mt-3 text-xs">{intern.story}</p>
                  <SkillBars skills={intern.skills} />
                  <Traits traits={intern.traits} />
                  <Potential guess={intern.potential} />
                  <div className="grow" />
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
        ))}
      </div>
    </section>
  )
}
