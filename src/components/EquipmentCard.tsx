import { buyEquipment, sellEquipment, toggleEquipmentInstalled } from '../engine/actions'
import type { EquipmentView } from '../engine/selectors'
import { gameStore } from '../engine/store'
import { BonusList } from './BonusList'
import { ConfirmButton } from './ConfirmButton'
import { formatMinuteRate, formatMoney, PER } from './format'
import { hint } from './hints'
import { SaveFor } from './SaveFor'
import { Sprite } from './Sprite'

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
          <h3 className="font-semibold">{item.name}</h3>
          <div className="text-xs text-muted">
            {owned ? `Level ${item.level} of ${item.maxLevel}, ${slots}` : slots}
          </div>
          <div className="mt-1 text-xs text-muted">{item.description}</div>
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
          <span className="text-xs text-muted">Top level</span>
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
