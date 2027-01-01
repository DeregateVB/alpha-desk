import { useId, useState, type ReactNode } from 'react'
import {
  fireStaff,
  learnSkill,
  promoteStaff,
  resetSkillBranch,
  setBreakAt,
  setRoleSkillPlan,
  setSkillPlan,
  setStudent,
  setTraderBudget,
  setTraderStretch,
  suggestFocus,
  takeCourse,
  toggleItem,
  toggleStaffRest,
} from '../engine/actions'
import {
  findAssetOption,
  type AssetOptionGroup,
  type FocusView,
  type StaffStatus,
  type StaffView,
  type TraderDeskView,
  type TradeView,
} from '../engine/selectors'
import { getStatsView, previewHonour, previewItem, previewPromotion } from '../engine/stats'
import type { LookView } from '../engine/looks'
import { gameStore } from '../engine/store'
import { getTopic } from '../help'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { AssetOptions } from './AssetOptions'
import { Box, Why } from './Box'
import { ConfirmButton } from './ConfirmButton'
import { Teamwork } from './Contributions'
import { Courses } from './Courses'
import { DeskTrades } from './DeskTrades'
import { formatAbout, formatDays, formatMoney, formatPercent, formatSigned, formatWholeMoney } from './format'
import { hint } from './hints'
import { Growth } from './Growth'
import { AdvisedBy, AttentionList, BackedBy, CaredBy, JobSetting, ProgrammedBy, SitsIn, SupportedBy, WatchedBy } from './Attention'
import { WIDE_SCREEN } from './layout'
import { LifeGoal } from './LifeGoal'
import { Memories } from './Memories'
import { Meter } from './Meter'
import { NumberField } from './NumberField'
import { OpenPersonalItems } from './PersonalItems'
import { Deltas } from './Deltas'
import { OpenTrades } from './OpenTrades'
import { Potential } from './Potential'
import { ReportCard, Verdict } from './ReportCard'
import { SkillBars } from './SkillBars'
import { OpenSkillTree } from './SkillTree'
import { Sprite } from './Sprite'
import { Stats } from './StatsWindow'
import { TabStrip } from './TabStrip'
import { Term } from './Term'
import { TraitList, Traits } from './Traits'

const STATUS: Readonly<Record<StaffStatus, { text: string; short: string; className: string }>> = {
  working: { text: 'Working', short: 'Working', className: 'text-up' },
  resting: { text: 'Resting', short: 'Resting', className: 'text-muted' },
  onBreak: { text: 'Takes a break', short: 'Break', className: 'text-muted' },
  burnedOut: { text: 'Burned out, recovering', short: 'Burned out', className: 'text-down' },
}

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'

interface StaffCardProps {
  member: StaffView
  /** What a person can be assigned to. */
  options: readonly AssetOptionGroup[]
  /** Their own trades, newest first. */
  trades: readonly TradeView[]
}

interface Part {
  id: string
  label: string
  /** Hidden for whoever has nothing there. */
  isFor?: (member: StaffView) => boolean
  waiting?: (member: StaffView) => number
  show: (props: StaffCardProps) => ReactNode
}

/** Everything about one person, in parts that each fit on a screen. A new part is one entry. */
const PARTS = [
  { id: 'work', label: 'Work', show: (props) => <Work {...props} /> },
  { id: 'report', label: 'Report', show: ({ member }) => <ReportCard member={member} /> },
  {
    id: 'trades',
    label: 'Trades',
    isFor: ({ desk }) => desk !== null,
    show: (props) => <Trades {...props} />,
  },
  {
    id: 'skills',
    label: 'Skill tree',
    isFor: ({ skillTree }) => skillTree.branches.length > 0,
    waiting: ({ canLearn, skillTree }) => (canLearn ? skillTree.pointsFree : 0),
    show: ({ member }) => <Skills member={member} />,
  },
  {
    id: 'courses',
    label: 'Courses',
    isFor: ({ courses }) => courses !== null,
    show: ({ member }) =>
      member.courses && (
        <Courses
          name={member.name}
          view={member.courses}
          onTake={(id, skill) => gameStore.dispatch((s) => takeCourse(s, member.id, id, skill))}
        />
      ),
  },
  { id: 'person', label: 'Person', show: ({ member }) => <Person member={member} /> },
  {
    id: 'items',
    label: 'Items',
    isFor: ({ personalItems }) => personalItems.items.length > 0,
    show: ({ member }) => (
      <OpenPersonalItems
        name={member.name}
        view={member.personalItems}
        onToggle={(id) => gameStore.dispatch((s) => toggleItem(s, member.id, id))}
        preview={(id) => previewItem(gameStore.getSnapshot().state, member.id, id)}
      />
    ),
  },
  {
    id: 'stats',
    label: 'Stats',
    show: ({ member }) => <Stats name={member.name} read={(state, more) => getStatsView(state, member.id, more)} />,
  },
] as const satisfies readonly Part[]

export type StaffPartId = (typeof PARTS)[number]['id']

interface OpenPart {
  partId: StaffPartId
  onOpenPart: (id: StaffPartId) => void
}

export function StaffCard({ partId, onOpenPart, ...props }: StaffCardProps & OpenPart) {
  const { member } = props
  // A large monitor always shows the trades beside the rest.
  const hasColumn = useMediaQuery(WIDE_SCREEN) && member.desk !== null
  const parts = PARTS.filter(
    (part: Part) => (part.isFor?.(member) ?? true) && !(hasColumn && part.id === 'trades'),
  )
  const open = parts.find(({ id }) => id === partId) ?? parts[0]
  return (
    <div className={hasColumn ? 'grid grid-cols-[minmax(0,1fr)_26rem] items-start gap-4' : ''}>
      <article aria-label={member.name} className="rounded border border-line bg-panel text-sm">
        <Header member={member} onOpenReport={() => onOpenPart('report')} />
        <TabStrip
          label={`About ${member.name}`}
          look="part"
          tabs={parts.map((part: Part & { id: StaffPartId }) => ({
            id: part.id,
            label: part.label,
            waiting: part.waiting?.(member),
          }))}
          open={open?.id}
          onOpen={onOpenPart}
        />
        {/* A new person starts with every box closed. */}
        <div key={member.id} className="p-4">{open?.show(props)}</div>
      </article>
      {hasColumn && (
        <aside aria-label={`Trades of ${member.name}`} className="rounded border border-line bg-panel p-4">
          <Trades {...props} />
        </aside>
      )}
    </div>
  )
}

/** One line about a person, for the list. */
export function StaffRow({ member }: { member: StaffView }) {
  const { text, className } = formatSigned(member.contribution, formatWholeMoney)
  const { pointsFree } = member.skillTree
  return (
    <span className="flex items-center gap-3">
      <Sprite id={member.spriteId} state={member.spriteState} size={32} />
      <span className="min-w-0 grow">
        <span className="flex justify-between gap-2">
          <span className="truncate font-semibold">{member.name}</span>
          {(member.focus || member.report?.total) && <span className={`shrink-0 tabular-nums ${className}`}>{text}</span>}
        </span>
        <span className="flex justify-between gap-2 text-muted">
          <span className="min-w-0">{member.title}, {member.isOnTrial ? 'on trial' : member.level}{member.band.rank > 0 && `, rank ${member.band.rank}`}</span>
          {member.status !== 'working' ? (
            <span className={`shrink-0 ${STATUS[member.status].className}`}>{STATUS[member.status].short}</span>
          ) : (
            member.promotions?.some(({ missing }) => missing.length === 0) ? (
              <span className="shrink-0 text-amber">can be promoted</span>
            ) : (
              member.canLearn && (
                <span className="shrink-0 text-amber">{pointsFree} {pointsFree === 1 ? 'point' : 'points'}</span>
              )
            )
          )}
        </span>
      </span>
    </span>
  )
}

function Header({ member, onOpenReport }: { member: StaffView; onOpenReport: () => void }) {
  const status = STATUS[member.status]
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 pt-3 pb-1">
      <Sprite id={member.spriteId} state={member.spriteState} size={48} />
      <div className="min-w-40 flex-1">
        <h3 className="font-semibold">{member.name}</h3>
        <div className="text-xs text-muted">
          <Term id={getTopic(member.role)?.id}>{member.title}</Term>, <Term id="level">level {member.level}</Term>, <Term id={member.role === 'trader' ? 'style' : 'skillRank'}>{member.rank}</Term>
          {member.band.rank > 0 && <>, <Term id="level">mastery rank {member.band.rank}</Term></>}
          {member.isOnTrial && <>, <Term id="trial">on trial</Term></>}
          {member.employer && `, works for ${member.employer}`}
          {', '}<span className={status.className}>{status.text}</span>
        </div>
        {member.promotions?.some(({ missing }) => missing.length === 0) && <div className="text-xs text-amber">Ready for a promotion, see Person.</div>}
        {member.report && <Verdict report={member.report} onOpen={onOpenReport} />}
        {member.personalItems.inUse.length > 0 && (
          <div className="text-xs text-amber">{member.personalItems.inUse.join(', ')}</div>
        )}
      </div>
      <div className="flex shrink-0 gap-2">
        <RestToggle member={member} />
        <FireButton member={member} />
      </div>
    </div>
  )
}

/** What they do now, how it goes, and what the player can set. */
function Work({ member, options }: StaffCardProps) {
  const { desk, focus, setting, helps, program, supported, room, cared, lifeGoal, memories } = member
  const hasWork = desk?.look || focus || setting || helps || program || supported || room || cared
  return (
    <div className="@container">
      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        {hasWork && (
          <Box title="Work">
            {desk?.look && <Look look={desk.look} beside={desk.sideLooks} />}
            {focus && <Focus member={member} focus={focus} options={options} />}
            {setting && <JobSetting staffId={member.id} setting={setting} />}
            {helps && <AttentionList view={helps} />}
            {program && <ProgrammedBy program={program} />}
            {supported && <SupportedBy supported={supported} />}
            {room && <SitsIn {...room} />}
            {cared && <CaredBy cared={cared} />}
          </Box>
        )}
        <div className="flex flex-col gap-4">
          <Box title="Condition">
            <div className="flex flex-col gap-1.5">
              <Meter
                label="XP"
                help="level"
                note={member.band.note}
                share={member.xpShare ?? 1}
                text={member.xpShare === null ? 'Max' : member.band.isWaiting ? 'Waits' : undefined}
              />
              <Meter label="Morale" help="morale" share={member.morale} tone="up" />
              <Meter label="Burnout" help="burnout" share={member.burnout} tone={member.burnoutWarning ? 'down' : 'muted'} />
            </div>
            {/* A hint needs a mouse, and a phone has none. Only masters are near the end of their era. */}
            {member.band.rank > 0 && <p className="text-xs text-muted">{member.band.note}</p>}
            {member.breakAt && (
              <div className="flex flex-wrap items-end gap-x-3 gap-y-1 text-xs">
                <NumberField
                  field={member.breakAt}
                  onCommit={(percent) => gameStore.dispatch((s) => setBreakAt(s, member.id, percent / 100))}
                />
                <span className="leading-8 text-muted"><Term id="breaks">burnout</Term>, then comes back alone</span>
                {member.breakAt.isOwn && (
                  <button
                    type="button"
                    onClick={() => gameStore.dispatch((s) => setBreakAt(s, null, (member.breakAt?.value ?? 0) / 100))}
                    className="leading-8 text-muted underline underline-offset-2 hover:text-text"
                  >
                    Use for everyone
                  </button>
                )}
              </div>
            )}
          </Box>
          {lifeGoal && (
            <Box title="Goal">
              <LifeGoal staffId={member.id} name={member.name} view={lifeGoal} />
            </Box>
          )}
          {desk && (
            <Box title="Money">
              <TraderDesk member={member} desk={desk} />
            </Box>
          )}
          {memories && (
            <Box>
              <Memories view={memories} />
            </Box>
          )}
        </div>
      </div>
    </div>
  )
}

function Trades({ member: { desk }, trades }: StaffCardProps) {
  if (!desk) return null
  return (
    <div className="flex flex-col gap-4 text-xs">
      <div>
        <h4 className="mb-2 text-muted">Open trades</h4>
        <OpenTrades positions={desk.positions} contracts={desk.contracts} />
        {desk.dividends > 0 && (
          <p className="mt-2 text-muted">Dividends earned so far, part of what they brought: <span>{formatMoney(desk.dividends)}</span></p>
        )}
      </div>
      <div>
        <h4 className="mb-2 text-muted"><Term id="desk">Latest trades</Term></h4>
        <DeskTrades trades={trades} />
      </div>
    </div>
  )
}

function Skills({ member }: { member: StaffView }) {
  return (
    <OpenSkillTree
      name={member.name}
      tree={member.skillTree}
      stats={(state, more) => getStatsView(state, member.id, more)}
      onLearn={(id, step) => gameStore.dispatch((s) => learnSkill(s, member.id, id, step))}
      onReset={(id) => gameStore.dispatch((s) => resetSkillBranch(s, member.id, id))}
      onPlan={(plan) => gameStore.dispatch((s) => setSkillPlan(s, member.id, plan))}
      forAll={{
        label: `Use for all ${member.roleName}`,
        onPlan: (plan) => gameStore.dispatch((s) => setRoleSkillPlan(s, member.role, plan)),
      }}
    />
  )
}

/** What they are like, and how they grow. */
function Person({ member }: { member: StaffView }) {
  return (
    <div className="@container">
      <div className="grid items-start gap-x-8 gap-y-4 @3xl:grid-cols-2">
        <div className="flex flex-col gap-4">
          <div>
            <SkillBars skills={member.skills} />
            <Potential guess={member.potential} />
          </div>
          <Teamwork links={member.teamwork} />
        </div>
        <div className="flex flex-col gap-4">
          <Promotions member={member} />
          <Traits traits={member.traits} />
          {member.honours.length > 0 && (
            <details className="mt-3 text-xs">
              <summary className="cursor-pointer rounded py-1 font-semibold hover:bg-raised">Titles and books ({member.honours.length})</summary>
              <div className="mt-2"><TraitList traits={member.honours} preview={(id) => previewHonour(gameStore.getSnapshot().state, member.id, id)} /></div>
            </details>
          )}
          <Growth
            name={member.name}
            view={member.growth}
            onTeach={(id) => gameStore.dispatch((s) => setStudent(s, member.id, id))}
          />
        </div>
      </div>
    </div>
  )
}

/** Folded away until somebody is ready, so that a new intern shows one quiet line. */
function Promotions({ member: { id, name, promotions, isOnTrial } }: { member: StaffView }) {
  // Opened by a tap, because a phone cannot point at anything.
  const [looked, setLooked] = useState<readonly string[]>([])
  if (!promotions) return null
  const ready = promotions.filter(({ missing }) => missing.length === 0).length
  return (
    <details className="text-xs" open={ready > 0}>
      <summary className="cursor-pointer rounded py-1 font-semibold hover:bg-raised">
        <Term id="promotion">Promotion</Term>
        {ready > 0 && <span className="text-amber"> ({ready} ready)</span>}
      </summary>
      <ul className="mt-2 flex flex-col gap-2">
        {promotions.map(({ to, name: type, description, missing, raise }) => (
          <li key={to} className="rounded border border-line p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">{type}</span>
              {missing.length === 0 && !isOnTrial ? (
                <button
                  type="button"
                  aria-label={`Make ${name} a ${type}`}
                  onClick={() => gameStore.dispatch((s) => promoteStaff(s, id, to))}
                  className="rounded border border-amber px-2 py-1 text-amber hover:bg-raised"
                >
                  Promote, wage +{Math.round((raise - 1) * 100)}%
                </button>
              ) : (
                <span className="text-muted">{isOnTrial ? 'after the trial' : `needs ${missing.join(', ')}`}</span>
              )}
            </div>
            <p className="mt-1 text-muted">{description}</p>
            <details onToggle={() => setLooked((was) => (was.includes(to) ? was : [...was, to]))}>
              <summary className="cursor-pointer rounded py-1 underline underline-offset-2 hover:bg-raised">What changes</summary>
              {looked.includes(to) && (
                <Deltas id={`${id}:${to}`} read={() => previewPromotion(gameStore.getSnapshot().state, id, to)} words={['now', 'then']} />
              )}
            </details>
          </li>
        ))}
      </ul>
    </details>
  )
}

function RestToggle({ member }: { member: StaffView }) {
  const burnedOut = member.status === 'burnedOut'
  const resting = burnedOut || member.status === 'resting'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={resting}
      aria-label={`Rest ${member.name}`}
      disabled={burnedOut}
      {...hint(burnedOut ? 'Returns to work once recovered' : undefined)}
      onClick={() => gameStore.dispatch((s) => toggleStaffRest(s, member.id))}
      className={`${BUTTON} disabled:opacity-50 ${resting ? 'border-amber text-amber' : ''}`}
    >
      {resting ? 'Rest: on' : 'Rest: off'}
    </button>
  )
}

function FireButton({ member }: { member: StaffView }) {
  return (
    <ConfirmButton
      label={`Fire ${member.name}`}
      onConfirm={() => gameStore.dispatch((s) => fireStaff(s, member.id))}
      className={BUTTON}
    >
      Fire
    </ConfirmButton>
  )
}

/** What they work on is their choice. The player can only say what they would like. */
function Focus({ member, focus, options }: Pick<StaffCardProps, 'member' | 'options'> & { focus: FocusView }) {
  const id = useId()
  const suggest = (key: string) => {
    const wish = findAssetOption(options, key)?.assignment ?? null
    gameStore.dispatch((s) => suggestFocus(s, member.id, wish))
  }
  const reason = !focus.isOnLoan && focus.days !== null ? focus.reason : null
  const climate = focus.expert?.climate ? focus.expert : null
  const next = focus.knows.filter((known) => known.next)
  const hasPulls = Boolean(focus.expert || focus.dream || focus.knows.length > 0)
  return (
    <div className="@container flex flex-col gap-3 text-xs">
      <Row label={<Term id="assignment">Works on</Term>}>
        <span className="font-semibold">{focus.label}</span>
        {focus.isOnLoan && <span className="text-muted">, as the client asked</span>}
        {reason && focus.days !== null && <span className="text-muted">, for {formatDays(focus.days)}</span>}
      </Row>
      {focus.expert && <Expert expert={focus.expert} />}
      {focus.dream && (
        <Row label={<Term id="lifeGoals">Dreams of</Term>}>Knowing everything about {focus.dream}, their goal in life.</Row>
      )}
      <Knowledge fields={focus.knows} />
      {(reason || climate || hasPulls) && (
        <Why>
          {reason && <p>{reason}.</p>}
          {climate && <Climate field={focus.label} expert={climate} />}
          {hasPulls && <p>They choose this themselves. What they like, dream of and know pulls at the choice, so these need not agree.</p>}
          {next.map(({ field, next }) => next && (
            <p key={field}>
              {field}: next in {formatDays(next.days)}, {next.rank.toLowerCase()}.
            </p>
          ))}
        </Why>
      )}
      {!focus.isOnLoan && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <label htmlFor={id} className="shrink-0 text-muted @md:w-28">You would like</label>
          <select
            id={id}
            value={focus.wishKey ?? ''}
            onChange={(event) => suggest(event.target.value)}
            className="rounded border border-line bg-raised px-2 py-1.5"
          >
            <option value="">Their own choice</option>
            <AssetOptions groups={options} />
          </select>
          {focus.wishKey && (
            <span className="text-muted">They think about it, but may still decide otherwise.</span>
          )}
        </div>
      )}
    </div>
  )
}

/** A label with what it says, below it where there is little room and beside it where there is more. */
function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 @md:flex-row @md:gap-x-3">
      <span className="shrink-0 text-muted @md:w-28">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

/** The industries that someone has got to know by working there. */
function Knowledge({ fields }: { fields: FocusView['knows'] }) {
  if (fields.length === 0) return null
  return (
    <Row label={<Term id="knowledge">Knows from work</Term>}>
      <ul className="flex flex-col gap-1">
        {fields.map(({ field, share, rank }) => (
          <li key={field}>
            {field} <span className="tabular-nums">{formatPercent(share, 0)}</span>
            <span className="text-muted">, {rank.charAt(0).toLowerCase() + rank.slice(1)}</span>
          </li>
        ))}
      </ul>
    </Row>
  )
}

/** How the industry that they work in is doing, and what that does to what they handle. */
function Climate({ field, expert: { climate, moreMoney } }: { field: string; expert: NonNullable<FocusView['expert']> }) {
  return (
    <span className="block text-muted">
      {field} does {climate}
      {Math.abs(moreMoney) >= 0.005 && `, so they handle ${formatPercent(Math.abs(moreMoney), 0)} ${moreMoney > 0 ? 'more' : 'less'} money there`}.
    </span>
  )
}

/** Who is an expert in what, and what they are like. */
function Expert({ expert: { field, isThere, nature } }: { expert: NonNullable<FocusView['expert']> }) {
  return (
    <Row label={<Term id="experts">Likes by nature</Term>}>
      <div className="flex flex-col gap-1">
        {field && <span className="font-semibold">Expert in {field}{!isThere && ', but works on something else now'}</span>}
        <span>{nature}.</span>
      </div>
    </Row>
  )
}

/** How much a trader may invest, and what they have made of it. */
function TraderDesk({ member, desk }: { member: StaffView; desk: TraderDeskView }) {
  return (
    <div className="flex flex-col gap-3 text-xs">
      <p className="font-semibold"><Term id="style">{desk.style.name}</Term></p>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
        <NumberField
          field={desk.budget}
          onCommit={(percent) =>
            gameStore.dispatch((s) => setTraderBudget(s, member.id, percent / 100))
          }
        />
        <span className="leading-8 text-muted tabular-nums">
          of <Term id="budget">free cash</Term>, {formatMoney(desk.invested)} of {formatMoney(desk.limit)} invested
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
        <span>
          <Term id="handles">Handles</Term> {formatAbout(desk.handles)} well{' '}
          <span className="text-muted">(more with skill and level)</span>
        </span>
        {(desk.choosesLimit || desk.stretch) && (
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={desk.stretch}
              onChange={(event) => {
                const stretch = event.target.checked
                gameStore.dispatch((s) => setTraderStretch(s, member.id, stretch))
              }}
              className="accent-amber"
            />
            Invest more anyway
            {desk.choosesLimit && `, at ${formatPercent(desk.focus, 0)} of their skill`}
          </label>
        )}
      </div>
      {desk.holdUp && <p className="text-amber">{desk.holdUp}</p>}
      {desk.backed && <BackedBy backed={desk.backed} />}
      {desk.advised && <AdvisedBy advised={desk.advised} />}
      {desk.watched && <WatchedBy watched={desk.watched} />}
      <Why>
        <p>{desk.style.description}</p>
      </Why>
    </div>
  )
}

/** So that the player sees that somebody is at work between two trades. */
function Look({ look: { subject, daysLeft }, beside }: { look: LookView; beside: readonly string[] }) {
  const left = daysLeft < 1 ? 'any moment' : `in about ${formatDays(Math.ceil(daysLeft))}`
  return (
    <p className="text-xs tabular-nums">
      <Term id="look">Thinks about</Term>{' '}
      {subject ? (
        <>
          {subject.action === 'buy' ? 'buying' : 'selling'} {subject.option && `a ${subject.option} on `}<span className="font-semibold">{subject.ticker}</span>
          <span className="text-muted">, decides {left}</span>
        </>
      ) : (
        <span className="text-muted">nothing worth the money, searches again {left}</span>
      )}
      {beside.length > 0 && <span className="block text-muted">And beside that about {beside.join(' and ')}</span>}
    </p>
  )
}
