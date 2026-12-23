import { useId } from 'react'
import { learnSkill, resetSkillBranch, setRoleSkillPlan, setSkillPlan } from '../engine/actions'
import type { SkillBranchView, SkillStepView, StaffView } from '../engine/selectors'
import { gameStore } from '../engine/store'
import { BonusList } from './BonusList'
import { ConfirmButton } from './ConfirmButton'
import { formatMoney } from './format'

/** How many branches a plan can name here. Nobody gets points for more. */
const PLAN_SLOTS = ['Learns on their own', 'Then'] as const

const BUTTON = 'rounded border border-line px-2 py-1 text-xs hover:bg-raised disabled:opacity-50'

export function SkillTree({ member }: { member: StaffView }) {
  const { branches, pointsFree, pointsTotal } = member.skillTree
  if (branches.length === 0) return null
  return (
    <details className="text-xs">
      <summary className="cursor-pointer rounded py-1 hover:bg-raised">
        <span className="font-semibold">Skill tree</span>{' '}
        <span className={pointsFree > 0 ? 'text-amber' : 'text-muted'}>
          {pointsTotal === 0
            ? 'First point at level 2'
            : `${pointsFree} of ${pointsTotal} ${pointsTotal === 1 ? 'point' : 'points'} free`}
        </span>
      </summary>
      <div className="mt-2 flex flex-col gap-3">
        <PlanSelect member={member} />
        {branches.map((branch) => (
          <Branch key={branch.id} member={member} branch={branch} />
        ))}
      </div>
    </details>
  )
}

function PlanSelect({ member }: { member: StaffView }) {
  const id = useId()
  const { plan, branches, roleName } = member.skillTree
  const change = (slot: number, branchId: string) => {
    const next = PLAN_SLOTS.map((_, i) => (i === slot ? branchId : (plan[i] ?? '')))
    // Without a first branch there is no plan.
    gameStore.dispatch((s) => setSkillPlan(s, member.id, next[0] ? next.filter(Boolean) : []))
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {PLAN_SLOTS.map((label, slot) => {
        if (slot > plan.length) return null
        return (
          <div key={label} className="flex items-center gap-2">
            <label htmlFor={`${id}-${slot}`} className="text-muted">{label}</label>
            <select
              id={`${id}-${slot}`}
              value={plan[slot] ?? ''}
              onChange={(event) => change(slot, event.target.value)}
              className="rounded border border-line bg-raised px-2 py-1.5"
            >
              <option value="">{slot === 0 ? 'Off, I decide' : 'Nothing else'}</option>
              {branches
                .filter((branch) => !plan.slice(0, slot).includes(branch.id))
                .map((branch) => (
                  <option key={branch.id} value={branch.id}>{branch.name}</option>
                ))}
            </select>
          </div>
        )
      })}
      <button
        type="button"
        title="Also for everyone you hire later"
        onClick={() => gameStore.dispatch((s) => setRoleSkillPlan(s, member.role, plan))}
        className={BUTTON}
      >
        Use for all {roleName}
      </button>
    </div>
  )
}

function Branch({ member, branch }: { member: StaffView; branch: SkillBranchView }) {
  return (
    <section aria-label={branch.name} className="rounded border border-line p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="font-semibold">{branch.name}</h4>
          <p className="text-muted">{branch.description}</p>
        </div>
        {branch.resetCost !== null &&
          (branch.canReset ? (
            <ConfirmButton
              label={`Reset ${branch.name} of ${member.name} for ${formatMoney(branch.resetCost)}`}
              onConfirm={() => gameStore.dispatch((s) => resetSkillBranch(s, member.id, branch.id))}
              className={`${BUTTON} shrink-0`}
            >
              Reset {formatMoney(branch.resetCost)}
            </ConfirmButton>
          ) : (
            <button type="button" disabled title="Not enough cash" className={`${BUTTON} shrink-0`}>
              Reset {formatMoney(branch.resetCost)}
            </button>
          ))}
      </div>
      <ol className="mt-2 divide-y divide-line">
        {branch.steps.map((step) => (
          <Step key={step.id} member={member} branch={branch} step={step} />
        ))}
      </ol>
    </section>
  )
}

interface StepProps {
  member: StaffView
  branch: SkillBranchView
  step: SkillStepView
}

function Step({ member, branch, step }: StepProps) {
  const price = `${step.cost} ${step.cost === 1 ? 'point' : 'points'}`
  return (
    <li className="flex items-start justify-between gap-3 py-2">
      <div className={step.status === 'locked' ? 'text-muted' : ''}>
        <div className={step.status === 'learned' ? 'text-amber' : ''}>{step.name}</div>
        <p className="mb-1 text-muted">{step.description}</p>
        <BonusList bonuses={step.bonuses} />
      </div>
      {step.status === 'next' ? (
        <button
          type="button"
          disabled={!branch.canLearn}
          aria-label={`Teach ${member.name} ${step.name} for ${price}`}
          onClick={() => gameStore.dispatch((s) => learnSkill(s, member.id, branch.id))}
          className={`${BUTTON} shrink-0 ${branch.canLearn ? 'border-amber text-amber' : ''}`}
        >
          {price}
        </button>
      ) : (
        <span className="shrink-0 px-2 py-1 text-muted">
          {step.status === 'learned' ? 'Learned' : price}
        </span>
      )}
    </li>
  )
}
