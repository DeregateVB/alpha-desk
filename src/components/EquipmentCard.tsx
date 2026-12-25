import { buyEquipment, leaveEquipmentKind, sellEquipment, toggleEquipmentInstalled } from '../engine/actions'
import type { EquipmentView } from '../engine/selectors'
import { gameStore } from '../engine/store'
import { BonusList } from './BonusList'
import { ConfirmButton } from './ConfirmButton'
import { formatMinuteRate, formatMoney, PER } from './format'
import { hint } from './hints'
import { SaveFor } from './SaveFor'
import { Sprite } from './Sprite'
import { Term } from './Term'

const BUTTON =
  'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised disabled:opacity-50 disabled:hover:bg-transparent'
const BUY_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs text-amber hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'

export function EquipmentCard({ item }: { item: EquipmentView }) {
  const owned = item.level > 0
  const slots = item.slots === 1 ? '1 slot' : `${item.slots} slots`
  return (
    <li className="flex flex-col gap-3 rounded border border-line bg-panel p-4 text-sm">
      <div className="flex items-start gap-3">
        <Sprite id={item.spriteId} state={item.installed ? 'active' : 'idle'} size={56} />
        <div className="min-w-0 grow">
          <h3 className="font-semibold">{item.kind?.name ?? item.name}</h3>
          <div className="text-xs text-muted">
            {item.kind && `${item.name}, `}
            {owned ? `Level ${item.level} of ${item.maxLevel}, ${slots}` : slots}
          </div>
          <div className="mt-1 text-xs text-muted">{item.kind?.description ?? item.description}</div>
        </div>
        {owned && (
          <div className={`shrink-0 text-xs ${item.installed ? 'text-up' : 'text-muted'}`}>
            {item.installed ? 'Installed' : 'In storage'}
          </div>
        )}
      </div>

      {owned && (
        <Level
          title={item.installed ? 'Now' : 'When installed'}
          upkeep={item.upkeepPerMinute}
          bonuses={item.bonuses}
        />
      )}
      {item.next && (
        <Level
          title={`Level ${item.next.level}`}
          upkeep={item.next.upkeepPerMinute}
          bonuses={item.next.bonuses}
        />
      )}

      {item.directions.length > 0 && <Directions item={item} />}

      <div className="mt-auto flex flex-wrap items-center gap-2 tabular-nums">
        {item.next ? (
          <button
            type="button"
            disabled={!item.next.canBuy}
            {...hint(item.next.canBuy ? undefined : 'Not enough cash')}
            aria-label={`${owned ? 'Upgrade' : 'Buy'} ${item.name} for ${formatMoney(item.next.cost)}`}
            onClick={() => gameStore.dispatch((s) => buyEquipment(s, item.id))}
            className={BUY_BUTTON}
          >
            {owned ? 'Upgrade' : 'Buy'} {formatMoney(item.next.cost)}
          </button>
        ) : (
          item.directions.length === 0 && <span className="text-xs text-muted">Top level</span>
        )}
        {item.next && (
          <SaveFor world="firm" kind="gear" args={[item.id, item.next.level]} label={`${item.name}, level ${item.next.level}`} />
        )}
        {owned && (
          <>
            <button
              type="button"
              disabled={!item.installed && !item.fits}
              {...hint(!item.installed && !item.fits ? 'Not enough free slots' : undefined)}
              aria-label={`${item.installed ? 'Store' : 'Install'} ${item.name}`}
              onClick={() => gameStore.dispatch((s) => toggleEquipmentInstalled(s, item.id))}
              className={BUTTON}
            >
              {item.installed ? 'Store' : 'Install'}
            </button>
            {item.kind && (
              <ConfirmButton
                label={`Give up ${item.kind.name} for ${formatMoney(item.kind.refund)}`}
                onConfirm={() => gameStore.dispatch((s) => leaveEquipmentKind(s, item.id))}
                className={BUTTON}
              >
                Go another way, {formatMoney(item.kind.refund)} back
              </ConfirmButton>
            )}
            <ConfirmButton
              label={`Sell ${item.name} for ${formatMoney(item.resaleValue)}`}
              onConfirm={() => gameStore.dispatch((s) => sellEquipment(s, item.id))}
              className={BUTTON}
            >
              Sell {formatMoney(item.resaleValue)}
            </ConfirmButton>
          </>
        )}
        {!owned && !item.fits && (
          <span className="text-xs text-muted">No free slot, goes to storage</span>
        )}
      </div>
    </li>
  )
}

/** The item can go one of these ways, and never two at once. */
function Directions({ item }: { item: EquipmentView }) {
  return (
    <div className="border-t border-line pt-2">
      <h4 className="mb-2 text-xs text-muted"><Term id="gearKinds">Pick one direction</Term></h4>
      <ul className="flex flex-col gap-3">
        {item.directions.map(({ id, name, description, next, top }) => (
          <li key={id} className="flex flex-col gap-2 rounded border border-line p-3">
            <div>
              <div className="font-semibold">{name}</div>
              <div className="text-xs text-muted">{description}</div>
            </div>
            <Level title={`Level ${next.level}`} upkeep={next.upkeepPerMinute} bonuses={next.bonuses} />
            <div className="text-muted">
              <div className="mb-1 text-xs">Later, at level {top.level}</div>
              <BonusList bonuses={top.bonuses} />
            </div>
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              <button
                type="button"
                disabled={!next.canBuy}
                {...hint(next.canBuy ? undefined : 'Not enough cash')}
                aria-label={`Pick ${name} for ${formatMoney(next.cost)}`}
                onClick={() => gameStore.dispatch((s) => buyEquipment(s, item.id, id))}
                className={BUY_BUTTON}
              >
                Pick this {formatMoney(next.cost)}
              </button>
              <SaveFor world="firm" kind="gear" args={[item.id, next.level, id]} label={name} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

interface LevelProps {
  title: string
  upkeep: number
  bonuses: EquipmentView['bonuses']
}

function Level({ title, upkeep, bonuses }: LevelProps) {
  return (
    <div className="border-t border-line pt-2">
      <div className="mb-1 flex justify-between text-xs text-muted tabular-nums">
        <span>{title}</span>
        <span>{formatMinuteRate(upkeep)} {PER}</span>
      </div>
      <BonusList bonuses={bonuses} />
    </div>
  )
}
