import { useId } from 'react'
import type { SkillBranchView, SkillStepView, SkillTreeView } from '../engine/selectors'
import { BonusList } from './BonusList'
import { ConfirmButton } from './ConfirmButton'
import { formatMoney } from './format'
import { hint, topicHint } from './hints'

/** How many branches a plan can name here. Nobody gets points for more. */
const PLAN_SLOTS = ['Learns on their own', 'Then'] as const

const BUTTON = 'rounded border border-line px-2 py-1 text-xs hover:bg-raised disabled:opacity-50'

export interface SkillTreeProps {
  /** Whose tree it is. */
  name: string
  tree: SkillTreeView
  onLearn: (branchId: string) => void
  onReset: (branchId: string) => void
  onPlan: (plan: string[]) => void
  /** Offers to give the plan to a whole group, such as all traders. */
  forAll?: { label: string; onPlan: (plan: string[]) => void }
}

export function SkillTree(props: SkillTreeProps) {
  const { branches, pointsFree, pointsTotal, nextPointLevel } = props.tree
  if (branches.length === 0) return null
  return (
    <details className="text-xs">
      <summary className="cursor-pointer rounded py-1 hover:bg-raised" {...topicHint('skillTree')}>
        <span className="font-semibold">Skill tree</span>{' '}
        <span className={pointsFree > 0 ? 'text-amber' : 'text-muted'}>
          {pointsTotal > 0 &&
            `${pointsFree} of ${pointsTotal} ${pointsTotal === 1 ? 'point' : 'points'} free`}
        </span>
        <span className="text-muted">
          {nextPointLevel !== null &&
            `${pointsTotal > 0 ? ', next' : 'First'} point at level ${nextPointLevel}`}
        </span>
      </summary>
      <div className="mt-2 flex flex-col gap-3">
        <PlanSelect {...props} />
        {branches.map((branch) => (
          <Branch key={branch.id} {...props} branch={branch} />
        ))}
      </div>
    </details>
  )
}

function PlanSelect({ tree, onPlan, forAll }: SkillTreeProps) {
  const id = useId()
  const { plan, branches } = tree
  const change = (slot: number, branchId: string) => {
    const next = PLAN_SLOTS.map((_, i) => (i === slot ? branchId : (plan[i] ?? '')))
    // Without a first branch there is no plan.
    onPlan(next[0] ? next.filter(Boolean) : [])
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
      {forAll && (
        <button
          type="button"
          {...hint('Also for everyone you hire later')}
          onClick={() => forAll.onPlan(plan)}
          className={BUTTON}
        >
          {forAll.label}
        </button>
      )}
    </div>
  )
}

type BranchProps = Pick<SkillTreeProps, 'name' | 'onLearn' | 'onReset'> & { branch: SkillBranchView }

function Branch({ name, branch, onLearn, onReset }: BranchProps) {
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
              label={`Reset ${branch.name} of ${name} for ${formatMoney(branch.resetCost)}`}
              onConfirm={() => onReset(branch.id)}
              className={`${BUTTON} shrink-0`}
            >
              Reset {formatMoney(branch.resetCost)}
            </ConfirmButton>
          ) : (
            <button type="button" disabled {...hint('Not enough cash')} className={`${BUTTON} shrink-0`}>
              Reset {formatMoney(branch.resetCost)}
            </button>
          ))}
      </div>
      <ol className="mt-2 divide-y divide-line">
        {branch.steps.map((step) => (
          <Step key={step.id} name={name} branch={branch} step={step} onLearn={onLearn} />
        ))}
      </ol>
    </section>
  )
}

interface StepProps extends Pick<SkillTreeProps, 'name' | 'onLearn'> {
  branch: SkillBranchView
  step: SkillStepView
}

function Step({ name, branch, step, onLearn }: StepProps) {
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
          aria-label={`Teach ${name} ${step.name} for ${price}`}
          onClick={() => onLearn(branch.id)}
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
