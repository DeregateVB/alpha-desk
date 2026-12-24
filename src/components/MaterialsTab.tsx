import { SaveFor } from './SaveFor'
import { applyForMine, openMine, setContractLimit, signContract } from '../engine/actions'
import {
  getMaterialsView,
  type MaterialsView,
  type MaterialView,
  type MineTypeView,
  type MineView,
} from '../engine/materialsView'
import { gameStore, type GameSnapshot } from '../engine/store'
import { ConfirmButton } from './ConfirmButton'
import { Explain } from './Explain'
import { Fact } from './Fact'
import {
  formatDays,
  formatPercent,
  formatRate,
  formatSigned,
  formatWholeMoney,
  formatYears,
  PER,
  PER_LONG,
} from './format'
import { ListDetail } from './ListDetail'
import { NumberField } from './NumberField'
import { Row } from './Row'
import type { Navigation } from './screens'
import { Section } from './Section'
import { TabPages } from './TabPages'
import { Term } from './Term'

const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs whitespace-nowrap text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'
const PANEL = 'min-w-0 rounded border border-line bg-panel p-4'

interface MaterialsTabProps {
  snapshot: GameSnapshot
  navigation: Navigation
}

/** Where the parts and raw materials of the player's own company come from. */
export function MaterialsTab({ snapshot, navigation }: MaterialsTabProps) {
  const view = getMaterialsView(snapshot.state)
  if (!view) {
    return (
      <p className="max-w-prose text-sm text-muted">
        Found your own company first. Then you can choose where its parts and materials come from.
      </p>
    )
  }
  return (
    <TabPages
      tabId="materials"
      snapshot={snapshot}
      navigation={navigation}
      pages={{
        needs: () => <Needs view={view} pickedId={navigation.pickedId} onPick={navigation.pick} />,
        mines: () => (
          <div className="flex flex-col gap-6">
            {view.mines.length > 0 && (
              <Section title="Your mines and farms" help="mines">
                <Mines mines={view.mines} />
              </Section>
            )}
            <Section title="Open a new one" help="mines">
              <Explain id="mines">
                Your own mine earns more when its material gets expensive, just when your factory pays
                more for it. When the price falls it earns little or even loses money, and at some
                point it is empty.
              </Explain>
              <ul className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
                {view.types.map((entry) => (
                  <MineOffer key={entry.type.id} entry={entry} />
                ))}
              </ul>
            </Section>
          </div>
        ),
      }}
    />
  )
}

interface NeedsProps {
  view: MaterialsView
  pickedId: string | null
  onPick: (id: string | null) => void
}

function Needs({ view, pickedId, onPick }: NeedsProps) {
  // Parts come first, because fewer things can take their place.
  const materials = [...view.materials].sort((a, b) => Number(a.isRaw) - Number(b.isRaw))
  return (
    <>
      <Explain id="materials">
        Raw materials include what the makers of your parts need, because you pay for it in the
        end. Your lines never wait for a delivery, but scarce goods cost more. Without a
        contract you pay the current price. A contract fixes the price for{' '}
        {formatDays(view.contractDays)}. It pays off when the price rises. When it falls you lose, because you have to take everything
        you ordered.
      </Explain>
      <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-3 rounded border border-line bg-panel px-4 py-2 text-xs">
        <label className="flex min-h-8 items-center gap-2">
          <input
            type="checkbox"
            checked={view.signsAlone}
            onChange={(event) =>
              gameStore.dispatch((s) => setContractLimit(s, event.target.checked ? view.limit.value : null))
            }
          />
          <Term id="contractRule">Sign and renew contracts by itself</Term>
        </label>
        {view.signsAlone && (
          <NumberField field={view.limit} onCommit={(limit) => gameStore.dispatch((s) => setContractLimit(s, limit))} />
        )}
        <p className="py-2 tabular-nums">
          All contracts so far, compared with buying without one: <SignedMoney amount={view.contractsSaved} />
        </p>
      </div>
      {materials.length === 0 && (
        <p className="text-xs">Your factory does not make anything yet, so it needs nothing.</p>
      )}
      <ListDetail
        label="Parts and raw materials"
        back="Materials"
        items={materials}
        openId={pickedId}
        onOpen={onPick}
        row={({ name, price, isRaw, contract, ownSupplier }) => (
          <Row
            title={name}
            value={formatPrice(price)}
            note={isRaw ? 'Raw material' : 'Part'}
            end={contract ? 'Contract' : ownSupplier ? 'Your own' : ''}
          />
        )}
        detail={(material) => <Material material={material} contractDays={view.contractDays} />}
      />
    </>
  )
}

/** Money per period of time, from a yearly amount. */
function Rate({ annual }: { annual: number }) {
  const { text, className } = formatSigned(annual, formatRate)
  return <span className={className}>{text}</span>
}

function SignedMoney({ amount }: { amount: number }) {
  const { text, className } = formatSigned(amount, formatWholeMoney)
  return <span className={className}>{text}</span>
}

/** 1.05 reads as 105% of the normal price. */
const formatPrice = (price: number): string => formatPercent(price, 0)

const SUPPLY: Readonly<Record<NonNullable<MaterialView['demand']>, string>> = {
  waiting: 'Scarce. Makers of computers and others want more than there is.',
  enough: 'Enough for everyone.',
  few: 'Too much of it on the market.',
}

function Material({ material, contractDays }: { material: MaterialView; contractDays: number }) {
  const { id, name, price, neededAnnual, extraAnnual, demand, contract, ownSupplier, offers } = material
  return (
    <article aria-label={name} className={PANEL}>
      <h4 className="mb-2 text-sm font-semibold">{name}</h4>
      <dl className="grid grid-cols-3 gap-3 text-sm tabular-nums">
        <Fact label={`Needed ${PER}`}>{formatRate(neededAnnual)}</Fact>
        <Fact label="Price, 100% is normal">{formatPrice(price)}</Fact>
        <Fact label={`Compared with normal ${PER}`}><Rate annual={-extraAnnual} /></Fact>
      </dl>
      {demand && <p className="mt-3 text-xs text-muted">{SUPPLY[demand]}</p>}
      {ownSupplier && <p className="mt-3 text-xs">Comes from your own company {ownSupplier}.</p>}
      {contract && (
        <p className="mt-3 text-xs tabular-nums">
          {contract.supplierName} delivers {formatRate(contract.volumeAnnual)} {PER_LONG} at{' '}
          {formatPrice(contract.price)} for another {formatDays(contract.daysLeft)}. Compared with the
          current price: <Rate annual={contract.savedAnnual} /> {PER_LONG}.
        </p>
      )}
      {offers.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead className="text-muted">
              <tr>
                {['Supplier', `Its sales ${PER}`, 'Fixed price', ''].map((label) => (
                  <th key={label} scope="col" className="py-1.5 pr-3 text-left font-normal whitespace-nowrap">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {offers.map((offer) => (
                <tr key={offer.supplierId} className="border-t border-line">
                  <th scope="row" className="py-2 pr-3 text-left">{offer.supplierName}</th>
                  <td className="py-2 pr-3">{formatRate(offer.salesAnnual)}</td>
                  <td className="py-2 pr-3">{formatPercent(offer.price, 1)}</td>
                  <td className="py-2 text-right">
                    <ConfirmButton
                      label={`Sign with ${offer.supplierName}`}
                      onConfirm={() => gameStore.dispatch((s) => signContract(s, id, offer.supplierId))}
                      className={MAIN_BUTTON}
                    >
                      Sign for {formatDays(contractDays)}
                    </ConfirmButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">
            Small suppliers are cheaper, but the contract is gone if one goes bankrupt.
          </p>
        </div>
      )}
    </article>
  )
}

function Mines({ mines }: { mines: readonly MineView[] }) {
  return (
    <>
      <div className="overflow-x-auto rounded border border-line bg-panel px-4 py-2">
        <table className="w-full text-xs tabular-nums">
          <thead className="text-muted">
            <tr>
              {['Name', 'Kind', `Profit ${PER}`, 'Covers', 'Empty in'].map((label) => (
                <th key={label} scope="col" className="py-1.5 pr-4 text-left font-normal whitespace-nowrap">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {mines.map((mine) => (
              <tr key={mine.id} className="border-t border-line">
                <th scope="row" className="py-2 pr-4 text-left">{mine.name}</th>
                <td className="py-2 pr-4">{mine.typeName}</td>
                <td className="py-2 pr-4"><Rate annual={mine.profitAnnual} /></td>
                <td className="py-2 pr-4">
                  {mine.covers === null
                    ? 'Sold to others'
                    : `${formatPercent(mine.covers, 0)} of your ${mine.materialName.toLowerCase()}`}
                </td>
                <td className="py-2 pr-4">
                  {mine.yearsLeft === null ? 'Never' : formatYears(mine.yearsLeft)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">
        They are subsidiaries. You choose and teach their CEOs in the Subsidiaries tab.
      </p>
    </>
  )
}

function MineOffer({ entry }: { entry: MineTypeView }) {
  const { type, materialName, status, claimId } = entry
  return (
    <li className={PANEL}>
      <h3 className="text-sm font-semibold">{type.name}</h3>
      <p className="mt-1 mb-3 text-xs text-muted">{type.description}</p>
      <dl className="mb-3 grid grid-cols-2 gap-3 text-sm tabular-nums">
        <Fact label="Makes">{materialName}</Fact>
        <Fact label="You need it">{entry.isNeeded ? 'Yes' : 'No'}</Fact>
        <Fact label="Price to build">{formatWholeMoney(entry.cost)}</Fact>
        <Fact label={`Usual profit ${PER}`}>{formatRate(entry.profitAnnual)}</Fact>
        <Fact label="Permit takes">{formatDays(type.permitDays)}</Fact>
        <Fact label="Lasts">{type.years === null ? 'Forever' : `About ${formatYears(type.years)}`}</Fact>
      </dl>
      {status === 'waiting' && (
        <p className="text-xs">The permit arrives in {formatDays(entry.daysLeft)}.</p>
      )}
      {status === 'none' && (
        <button
          type="button"
          disabled={!entry.canApply}
          onClick={() => gameStore.dispatch((s) => applyForMine(s, type.id))}
          className={MAIN_BUTTON}
        >
          Apply for a permit, {formatWholeMoney(type.permitFee)}
        </button>
      )}
      {status === 'none' && (
        <SaveFor world="company" kind="minePermit" args={[type.id]} label={`a permit for a ${type.name.toLowerCase()}`} />
      )}
      {claimId !== null && (
        <SaveFor world="company" kind="mine" args={[claimId]} label={`the ${type.name.toLowerCase()}`} />
      )}
      {status === 'granted' && claimId !== null && (
        <button
          type="button"
          disabled={!entry.canOpen}
          onClick={() => gameStore.dispatch((s) => openMine(s, claimId))}
          className={MAIN_BUTTON}
        >
          Build for {formatWholeMoney(entry.cost)}
        </button>
      )}
    </li>
  )
}
