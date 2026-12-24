import { SaveFor } from './SaveFor'
import { Fragment, type ReactNode } from 'react'
import {
  hireCeo,
  learnCeoSkill,
  resetCeoSkillBranch,
  sellSubsidiary,
  sendAsCeo,
  setCeoSkillPlan,
  setExtraMoney,
  setSupplier,
  takeOverCompany,
} from '../engine/actions'
import { getManagerStatsView } from '../engine/companyStats'
import { gameStore, type GameSnapshot } from '../engine/store'
import {
  getGroupView,
  type GroupView,
  type InterestView,
  type ManagerView,
  type OfferView,
  type SubsidiaryView,
  type SupplyView,
  type VisitView,
} from '../engine/subsidiaryView'
import { useKept } from '../hooks/useKept'
import { Quality } from './CompanyPage'
import { ConfirmButton } from './ConfirmButton'
import { Explain } from './Explain'
import { Fact } from './Fact'
import {
  formatDays,
  formatGrowth,
  formatMoney,
  formatPercent,
  formatRate,
  formatSigned,
  formatWholeMoney,
  PER,
  PER_LONG,
} from './format'
import { hint } from './hints'
import { ListDetail } from './ListDetail'
import { Meter } from './Meter'
import { Row } from './Row'
import type { Navigation } from './screens'
import { Section } from './Section'
import { OpenSkillTree, STATUS_LABELS } from './SkillTree'
import { StatsButton } from './StatsWindow'
import { TabPages } from './TabPages'
import { TabStrip } from './TabStrip'
import { Term } from './Term'
import { getSkillRank } from '../data/skillRanks'
import { Potential } from './Potential'
import { Traits } from './Traits'

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs tabular-nums hover:bg-raised'
const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs whitespace-nowrap text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'

interface SubsidiariesTabProps {
  snapshot: GameSnapshot
  navigation: Navigation
}

/** Companies that the player's own company has taken over, and those it could buy. */
export function SubsidiariesTab({ snapshot, navigation }: SubsidiariesTabProps) {
  const { pickedId, pick } = navigation
  const view = getGroupView(snapshot.state)
  if (!view) {
    return (
      <p className="max-w-prose text-sm text-muted">
        Found your own company first. With the money it earns, it can take over suppliers and
        rivals.
      </p>
    )
  }
  return (
    <TabPages
      tabId="subsidiaries"
      snapshot={snapshot}
      navigation={navigation}
      pages={{
        own: () => <Own view={view} pickedId={pickedId} onPick={pick} />,
        buy: () => (
          <div className="flex flex-col gap-6">
            {view.offers.map(({ relation, title, hint: why, entries }) => (
              <Section key={relation} title={`${title} you could take over`}>
                <p className="mb-2 text-xs text-muted">{why}</p>
                <Offers entries={entries} />
              </Section>
            ))}
          </div>
        ),
        shares: () => <Interests entries={view.interests} />,
      }}
    />
  )
}

interface OwnProps {
  view: GroupView
  pickedId: string | null
  onPick: (id: string | null) => void
}

function Own({ view, pickedId, onPick }: OwnProps) {
  const { companies, visits } = view
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Overview view={view} />
        {companies.length === 0 && (
          <p className="text-sm">None yet. Under “Take over” you see who would sell.</p>
        )}
        <ListDetail
          label="Your subsidiaries"
          back="Your companies"
          items={companies}
          openId={pickedId}
          onOpen={onPick}
          row={({ name, profitAnnual, ceo }) => (
            <Row title={name} value={<Rate annual={profitAnnual} />} note={ceo.name} end={PER} />
          )}
          detail={(company) => <Subsidiary key={company.id} company={company} />}
        />
      </div>
      {visits.length > 0 && <Visits visits={visits} />}
    </div>
  )
}

/** Money per period of time, from a yearly amount. */
function Rate({ annual }: { annual: number }) {
  const { text, className } = formatSigned(annual, formatRate)
  return <span className={className}>{text}</span>
}

function Overview({ view }: { view: GroupView }) {
  return (
    <>
      <Explain id="subsidiaries">
        Your company pays for a takeover and gets what the other one earns. If it has a stock,
        everyone who holds shares gets paid, and the stock is gone. Your trading firm knows of
        the plan, so it only gets the market price. A subsidiary runs itself. You only choose its CEO, who picks everyone else.
      </Explain>
      {view.companies.length > 0 && (
        <dl className="mb-4 grid grid-cols-2 gap-3 rounded border border-line bg-panel px-4 py-3 text-sm tabular-nums sm:grid-cols-4">
          <Fact label="Company cash">{formatWholeMoney(view.cash)}</Fact>
          <Fact label="Subsidiaries">{view.companies.length}</Fact>
          <Fact label={`They earn ${PER}`}><Rate annual={view.profitAnnual} /></Fact>
          <Fact label={`Saved on supplies ${PER}`} help="supplier"><Rate annual={view.savedAnnual} /></Fact>
        </dl>
      )}
    </>
  )
}

function Visits({ visits }: { visits: VisitView[] }) {
  return (
    <Section title="Help inside your group" help="groupVisits">
      <ul className="flex flex-col divide-y divide-line rounded border border-line bg-panel px-4 text-sm">
        {visits.map(({ key, who, what, change, daysLeft, saved }) => (
          <li
            key={key}
            className={`flex flex-wrap items-baseline justify-between gap-x-4 py-2 ${daysLeft === null ? 'text-muted' : ''}`}
          >
            <span>{who}</span>
            <span className="text-xs tabular-nums">
              {what} {change < 0 ? '−' : '+'}{formatPercent(Math.abs(change), 1)}
              {saved > 0 && <>, saved <span className="text-up">{formatWholeMoney(saved)}</span></>}
              {daysLeft !== null && `, ${formatDays(daysLeft)} left`}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  )
}

/** What there is to see and decide about a subsidiary. Each part fits on a screen. */
const PARTS = [
  { id: 'business', label: 'Business', show: (company) => <Business company={company} /> },
  { id: 'ceo', label: 'CEO', show: (company) => <Ceo company={company} /> },
  { id: 'skills', label: 'Skill tree', show: (company) => <CeoSkills company={company} /> },
  { id: 'team', label: 'Team', show: (company) => <Team company={company} /> },
] as const satisfies readonly { id: string; label: string; show: (company: SubsidiaryView) => ReactNode }[]

const canLearn = ({ skillTree }: ManagerView): boolean =>
  skillTree.branches.some(({ stages }) => stages.flat().some((step) => step.canLearn))

function Subsidiary({ company }: { company: SubsidiaryView }) {
  const { id, name, ceo } = company
  // Stays open for the next company, so that they can be compared.
  const [partId, setPartId] = useKept<string>('subsidiary', PARTS[0].id)
  const open = PARTS.find((part) => part.id === partId) ?? PARTS[0]
  return (
    <article aria-label={name} className="min-w-0 rounded border border-line bg-panel text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-1">
        <h3 className="font-semibold">{name}</h3>
        <ConfirmButton
          label={`Sell ${name}`}
          onConfirm={() => gameStore.dispatch((s) => sellSubsidiary(s, id))}
          className={`${BUTTON}`}
        >
          Sell for {formatWholeMoney(company.saleValue)}
        </ConfirmButton>
      </div>
      <TabStrip
        label={`About ${name}`}
        look="part"
        tabs={PARTS.map((part) => ({
          id: part.id,
          label: part.label,
          waiting: part.id === 'skills' && canLearn(ceo) ? ceo.skillTree.pointsFree : 0,
        }))}
        open={open.id}
        onOpen={setPartId}
      />
      <div className="p-4">{open.show(company)}</div>
    </article>
  )
}

function Business({ company }: { company: SubsidiaryView }) {
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 tabular-nums sm:grid-cols-3">
        <Fact label={`Sales ${PER}`}>{formatRate(company.revenueAnnual)}</Fact>
        <Fact label={`Profit ${PER}`}><Rate annual={company.profitAnnual} /></Fact>
        <Fact label={`Wages of the managers ${PER}`}>{formatRate(company.wagesAnnual)}</Fact>
      </dl>
      {company.products.map((product) => (
        <div key={product.name} className="text-xs">
          <div className="font-semibold">{product.name}</div>
          <Quality quality={product.quality} label="Quality" />
        </div>
      ))}
      {company.supplies.map((supply) => (
        <Supply key={supply.goodId} companyId={company.id} supply={supply} />
      ))}
      <ExtraMoney company={company} />
    </div>
  )
}

function Ceo({ company }: { company: SubsidiaryView }) {
  const { id, ceo, style } = company
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold"><Term id="ceo">CEO</Term>: {ceo.name}</h4>
        <StatsOf companyId={id} postId={null} person={ceo} />
      </div>
      <Person person={ceo} note={style} />
      <Successors company={company} />
    </div>
  )
}

function CeoSkills({ company: { id, ceo } }: { company: SubsidiaryView }) {
  return (
    <OpenSkillTree
      name={ceo.name}
      tree={ceo.skillTree}
      stats={(state, more) => getManagerStatsView(state, id, null, more)}
      onLearn={(branch, step) => gameStore.dispatch((s) => learnCeoSkill(s, id, branch, step))}
      onReset={(branch) => gameStore.dispatch((s) => resetCeoSkillBranch(s, id, branch))}
      onPlan={(plan) => gameStore.dispatch((s) => setCeoSkillPlan(s, id, plan))}
    />
  )
}

/** Whom the CEO has picked. */
function Team({ company }: { company: SubsidiaryView }) {
  const { id, ceo } = company
  return (
    <>
      <p className="mb-3 text-xs text-muted">
        {ceo.name} chooses these people and what they learn, and looks at the team again{' '}
        {company.reviewDays > 0 ? `in ${formatDays(company.reviewDays)}` : 'very soon'}.
      </p>
      <ul className="grid items-start gap-4 lg:grid-cols-2">
        {company.posts.map((post) => (
          <li key={post.id} className="min-w-0 rounded border border-line p-4">
            <h3 className="text-sm font-semibold">{post.name}</h3>
            <p className="mt-1 mb-2 text-xs text-muted">{post.description}</p>
            {post.person ? (
              <>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                  {post.person.name}
                  <StatsOf companyId={id} postId={post.id} person={post.person} />
                </div>
                <Person person={post.person} />
                <Learned person={post.person} />
              </>
            ) : (
              <p className="text-xs">
                {ceo.name} does this on the side, skill {Math.round(post.skill)}.
              </p>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

interface StatsOfProps {
  companyId: string
  /** Null for the CEO. */
  postId: string | null
  person: ManagerView
}

const StatsOf = ({ companyId, postId, person }: StatsOfProps) => (
  <StatsButton
    name={person.name}
    read={(state, more) => getManagerStatsView(state, companyId, postId, more)}
    className={BUTTON}
  />
)

function Person({ person, note }: { person: ManagerView; note?: string }) {
  const { skill, wageAnnual, level, progress } = person
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-3 gap-3 text-sm tabular-nums">
        <Fact label="Skill">{Math.round(skill)}</Fact>
        <Fact label={`Wage ${PER}`}>{formatRate(wageAnnual)}</Fact>
        {note && <Fact label="Style">{note}</Fact>}
      </dl>
      <Traits traits={person.traits} />
      <Potential guess={person.potential} />
      <Meter
        label={`Level ${level}, ${getSkillRank(skill).name}`}
        share={progress}
        text={progress < 1 ? formatPercent(progress, 0) : 'Highest'}
        tone="up"
      />
    </div>
  )
}

/** The tree of someone the player cannot teach. */
function Learned({ person }: { person: ManagerView }) {
  const { branches, pointsFree, pointsTotal } = person.skillTree
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer rounded py-1 hover:bg-raised">
        <span className="font-semibold">Skill tree</span>{' '}
        <span className="text-muted">
          {pointsTotal - pointsFree} of {pointsTotal} points used
        </span>
      </summary>
      {branches.map((branch) => (
        <section key={branch.id} aria-label={branch.name} className="mt-2">
          <h4 className="font-semibold">{branch.name}</h4>
          <ul>
            {branch.stages.flat().map((step) => (
              <li
                key={step.id}
                {...hint(step.description)}
                className={`flex justify-between gap-3 py-0.5 ${step.status === 'learned' ? 'text-amber' : 'text-muted'}`}
              >
                {step.name}
                <span>{STATUS_LABELS[step.status] ?? `Costs ${step.cost}`}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </details>
  )
}

function Supply({ companyId, supply }: { companyId: string; supply: SupplyView }) {
  const { goodId, name, isUsed, neededAnnual, deliveredAnnual, savedAnnual } = supply
  const good = name.toLowerCase()
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-xs">
      <div className="max-w-prose">
        <div className="font-semibold">
          {isUsed ? `You buy ${good} here` : `You buy ${good} from others`}
        </div>
        <p className="text-muted tabular-nums">
          {neededAnnual > 0
            ? `It can deliver ${formatPercent(deliveredAnnual / neededAnnual, 0)} of what you need, which ${savedAnnual >= 0 ? 'saves' : 'costs'} ${formatRate(Math.abs(savedAnnual))} ${PER_LONG}.`
            : 'Your factory does not make anything yet, so it needs none.'}
          {supply.lowersQuality && ' Its quality is too low, so your own products get worse.'}
        </p>
      </div>
      <button
        type="button"
        onClick={() => gameStore.dispatch((s) => setSupplier(s, goodId, isUsed ? null : companyId))}
        className={BUTTON}
      >
        {isUsed ? 'Buy from others' : 'Buy here'}
      </button>
    </div>
  )
}

function ExtraMoney({ company }: { company: SubsidiaryView }) {
  const { id, name, extraMoney, ceo } = company
  const { share, options, fund, saved, lastUse } = extraMoney
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-prose">
          <div className="font-semibold">Extra money</div>
          <p className="text-muted">
            {ceo.name} decides what it is used for, such as courses or research. A weak CEO wastes
            a part of it.
          </p>
        </div>
        <select
          aria-label={`Extra money for ${name}`}
          value={share}
          onChange={(event) => {
            const value = Number(event.target.value)
            gameStore.dispatch((s) => setExtraMoney(s, id, value))
          }}
          className="rounded border border-line bg-raised px-2 py-1.5"
        >
          {options.map((option) => (
            <option key={option.share} value={option.share}>
              {option.share === 0 ? 'None' : `${formatRate(option.annual)} ${PER}`}
            </option>
          ))}
        </select>
      </div>
      {(share > 0 || fund > 0 || lastUse) && (
        <dl className="grid grid-cols-2 gap-3 text-sm tabular-nums sm:grid-cols-3">
          <Fact label="Not spent yet" help="extraMoney">{formatWholeMoney(fund)}</Fact>
          <Fact label={`Courses save ${PER}`}>{formatRate(saved)}</Fact>
          <Fact label="Last used for">
            {lastUse ? `${lastUse.label}, ${formatWholeMoney(lastUse.amount)}` : 'Nothing yet'}
          </Fact>
        </dl>
      )}
    </div>
  )
}

function Successors({ company }: { company: SubsidiaryView }) {
  return (
    <details className="text-xs">
      <summary className="cursor-pointer rounded py-1 font-semibold hover:bg-raised">
        Choose another CEO
      </summary>
      <div className="overflow-x-auto">
        <table className="w-full tabular-nums">
          <thead className="text-muted">
            <tr>
              {['Name', 'Skill', 'Style', `Wage ${PER}`, ''].map((label) => (
                <th key={label} scope="col" className="py-1.5 pr-3 text-left font-normal whitespace-nowrap">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {company.candidates.map((person) => (
              <Fragment key={person.id}>
              <tr className="border-t border-line">
                <th scope="row" className="py-2 pr-3 text-left">{person.name}</th>
                <td className="py-2 pr-3">{Math.round(person.skill)}</td>
                <td className="py-2 pr-3">{person.style}</td>
                <td className="py-2 pr-3">{formatRate(person.wageAnnual)}</td>
                <td className="py-2 text-right">
                  {person.status === 'hired' && <span className="text-amber">Is the CEO</span>}
                  {person.status === 'busy' && <span className="text-muted">Runs another company</span>}
                  {(person.status === 'available' || person.status === 'tooExpensive') && (
                    <button
                      type="button"
                      aria-label={`Make ${person.name} CEO`}
                      disabled={person.status === 'tooExpensive'}
                      onClick={() => gameStore.dispatch((s) => hireCeo(s, company.id, person.id))}
                      className={MAIN_BUTTON}
                    >
                      Hire for {formatWholeMoney(person.hireCost)}
                    </button>
                  )}
                  <SaveFor world="company" kind="ceo" args={[company.id, person.id]} label={person.name} />
                </td>
              </tr>
              <tr>
                <td colSpan={5} className="pb-3">
                  <Traits traits={person.traits} />
                  <Potential guess={person.potential} />
                </td>
              </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {company.ownPeople.length > 0 && (
        <>
          <p className="mt-3 mb-1 text-muted">
            Or send someone from your own factory. Their job there is free then.
          </p>
          <ul>
            {company.ownPeople.map(({ slot, siteId, name, skill, job }) => (
              <li key={`${slot}-${siteId}`} className="flex items-center justify-between gap-3 border-t border-line py-2">
                <span>
                  {name}, {job.toLowerCase()}, skill {Math.round(skill)}
                </span>
                <ConfirmButton
                  label={`Send ${name}`}
                  onConfirm={() => gameStore.dispatch((s) => sendAsCeo(s, company.id, slot, siteId))}
                  className={BUTTON}
                >
                  Send
                </ConfirmButton>
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  )
}

function Offers({ entries }: { entries: readonly OfferView[] }) {
  if (entries.length === 0) {
    return <p className="text-xs">Nobody wants to sell right now.</p>
  }
  return (
    <div className="overflow-x-auto rounded border border-line bg-panel px-4 py-2">
      <table className="w-full text-xs tabular-nums">
        <thead className="text-muted">
          <tr>
            {['Company', 'Makes', 'Quality', `Sales ${PER}`, `Growth ${PER}`, `Profit ${PER}`, ''].map((label) => (
              <th key={label} scope="col" className="py-1.5 pr-4 text-left font-normal whitespace-nowrap">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {entries.map((offer) => (
            <tr key={offer.id} className="border-t border-line">
              <th scope="row" className="py-2 pr-4 text-left">
                {offer.name}
                {offer.stock && <StockTerms stock={offer.stock} />}
              </th>
              <td className="py-2 pr-4">{offer.productName}</td>
              <td className="py-2 pr-4">{offer.quality}</td>
              <td className="py-2 pr-4">{formatRate(offer.revenueAnnual)}</td>
              <td className="py-2 pr-4">{formatGrowth(offer.growth).text}</td>
              <td className="py-2 pr-4"><Rate annual={offer.profitAnnual} /></td>
              <td className="py-2 text-right">
                {offer.canPay ? (
                  <ConfirmButton
                    label={`Take over ${offer.name}`}
                    onConfirm={() => gameStore.dispatch((s) => takeOverCompany(s, offer.id))}
                    className={MAIN_BUTTON}
                  >
                    Buy for {formatWholeMoney(offer.price)}
                  </ConfirmButton>
                ) : (
                  <button type="button" disabled {...hint('Not enough cash')} className={MAIN_BUTTON}>
                    Buy for {formatWholeMoney(offer.price)}
                  </button>
                )}
                <SaveFor world="company" kind="takeover" args={[offer.id]} label={offer.name} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function StockTerms({ stock }: { stock: NonNullable<OfferView['stock']> }) {
  return (
    <div className="font-normal text-muted">
      {stock.ticker}, {formatMoney(stock.payout)} per share
      {stock.received.map(({ id, name, amount }) => (
        <div key={id}>{name} gets {formatWholeMoney(amount)}</div>
      ))}
    </div>
  )
}

/** What the player loses elsewhere when one of these companies does badly. */
function Interests({ entries }: { entries: readonly InterestView[] }) {
  if (entries.length === 0) {
    return (
      <p className="max-w-prose text-xs text-muted">
        Your trading firm and your hedge fund hold no shares of them, so you lose nothing when
        they do badly.
      </p>
    )
  }
  return (
    <>
      <p className="mb-2 max-w-prose text-xs text-muted">
        When you win customers from a rival, its stock can fall. Then you lose money on these
        shares.
      </p>
      <div className="overflow-x-auto rounded border border-line bg-panel px-4 py-2">
        <table className="w-full text-xs tabular-nums">
          <thead className="text-muted">
            <tr>
              {['Company', 'Is a', 'Held by', 'Shares', 'Through ETFs'].map((label) => (
                <th key={label} scope="col" className="py-1.5 pr-4 text-left font-normal whitespace-nowrap">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.flatMap(({ id, name, ticker, relation, accounts }) =>
              accounts.map((account) => (
                <tr key={`${id} ${account.id}`} className="border-t border-line">
                  <th scope="row" className="py-2 pr-4 text-left">
                    {name} <span className="font-normal text-muted">{ticker}</span>
                  </th>
                  <td className="py-2 pr-4">{relation === 'rival' ? 'Rival' : 'Supplier'}</td>
                  <td className="py-2 pr-4">{account.name}</td>
                  <td className="py-2 pr-4">{formatWholeMoney(account.shares)}</td>
                  <td className="py-2 pr-4">{formatWholeMoney(account.throughFunds)}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
