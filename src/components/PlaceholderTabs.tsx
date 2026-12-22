import type { ReactNode } from 'react'
import { EQUIPMENT } from '../data/equipment'
import { OFFICE_TIERS } from '../data/offices'
import { STAFF_ARCHETYPES } from '../data/staff'
import type { StaffRole } from '../types/game'
import { formatMoney } from './format'
import { Sprite } from './Sprite'

/** Previews of future systems, filled from the registries. No actions yet. */

export function StaffTab() {
  return (
    <Placeholder intro="Hiring is not open yet. Traders and analysts will work here.">
      <StaffGroup title="Traders" role="trader" />
      <StaffGroup title="Analysts" role="analyst" />
    </Placeholder>
  )
}

export function AutomationTab() {
  return (
    <Placeholder intro="Automation is not open yet. Trading rules will run here from the top of the list down, so the most important rule gets the cash first.">
      {null}
    </Placeholder>
  )
}

export function OfficeTab() {
  return (
    <Placeholder intro="Upgrades are not on sale yet. Offices and gear will improve the whole desk.">
      <Group title="Offices">
        {OFFICE_TIERS.map((item) => (
          <PreviewItem key={item.id} {...item} />
        ))}
      </Group>
      <Group title="Gear">
        {EQUIPMENT.map((item) => (
          <PreviewItem key={item.id} {...item} />
        ))}
      </Group>
    </Placeholder>
  )
}

function StaffGroup({ title, role }: { title: string; role: StaffRole }) {
  return (
    <Group title={title}>
      {STAFF_ARCHETYPES.filter((item) => item.role === role).map((item) => (
        <PreviewItem key={item.id} {...item} cost={item.hireCost} />
      ))}
    </Group>
  )
}

function Placeholder({ intro, children }: { intro: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-6">
      <p className="max-w-prose text-sm text-muted">{intro}</p>
      {children}
    </section>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      <ul className="max-w-3xl divide-y divide-line rounded border border-line bg-panel">{children}</ul>
    </div>
  )
}

interface PreviewItemProps {
  name: string
  description: string
  spriteId: string
  cost: number
}

function PreviewItem({ name, description, spriteId, cost }: PreviewItemProps) {
  return (
    <li className="flex items-center gap-4 p-3 text-sm">
      <Sprite id={spriteId} size={48} />
      <div className="grow">
        <div className="font-semibold">{name}</div>
        <div className="text-muted">{description}</div>
      </div>
      <div className="text-muted tabular-nums">{cost > 0 ? formatMoney(cost) : 'Free'}</div>
    </li>
  )
}
