import { useId } from 'react'
import type { SkillBranchView, SkillStepView, SkillTreeView } from '../engine/selectors'
import { BonusList } from './BonusList'
import { ConfirmButton } from './ConfirmButton'
import { formatMoney } from './format'
import { hint, topicHint } from './hints'
import { Term } from './Term'

/** How many branches a plan can name here. Nobody gets points for more. */
const PLAN_SLOTS = ['Learns on their own', 'Then', 'Then'] as const

const BUTTON = 'rounded border border-line px-2 py-1 text-xs hover:bg-raised disabled:opacity-50'

export interface SkillTreeProps {
  /** Whose tree it is. */
  name: string
  tree: SkillTreeView
  onLearn: (branchId: string, stepId: string) => void
  onReset: (branchId: string) => void
  onPlan: (plan: string[]) => void
  /** Offers to give the plan to a whole group, such as all traders. */
  forAll?: { label: string; onPlan: (plan: string[]) => void }
}

export function SkillTree(props: SkillTreeProps) {
  const { branches, pointsFree, pointsTotal, nextPointLevel, hasHiddenLine } = props.tree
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
        {hasHiddenLine && (
          <p className="rounded border border-dashed border-line p-3 text-muted">
            <Term id="skillLine">Skill line</Term>: there is more in {props.name} than anyone knows yet. It shows after some time at work.
          </p>
        )}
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
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-2"
      {...hint('Where they can learn only one of several steps, they choose for themselves')}
    >
      {PLAN_SLOTS.map((label, slot) => {
        if (slot > plan.length) return null
        return (
          <div key={slot} className="flex items-center gap-2">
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
    <section
      aria-label={branch.name}
      className={`rounded border p-3 ${branch.rarityName ? 'border-amber' : 'border-line'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="font-semibold">
            {branch.name}
            {branch.rarityName && (
              <span className="font-normal text-amber"> Found at work, {branch.rarityName.toLowerCase()}</span>
            )}
          </h4>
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
        {branch.stages.map((stage) => (
          <li key={stage[0]?.id} className="py-2">
            {stage.length > 1 && <p className="mb-1 font-semibold">Only one of these</p>}
            <div className={stage.length > 1 ? 'grid gap-x-6 gap-y-2 sm:grid-cols-2' : ''}>
              {stage.map((step) => (
                <Step key={step.id} name={name} step={step} onLearn={(id) => onLearn(branch.id, id)} />
              ))}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

export const STATUS_LABELS: Partial<Record<SkillStepView['status'], string>> = {
  learned: 'Learned',
  passed: 'Not taken',
}

interface StepProps {
  name: string
  step: SkillStepView
  onLearn: (stepId: string) => void
}

function Step({ name, step, onLearn }: StepProps) {
  const price = `${step.cost} ${step.cost === 1 ? 'point' : 'points'}`
  return (
    <div className="flex items-start justify-between gap-3">
      <div className={step.status === 'locked' || step.status === 'passed' ? 'text-muted' : ''}>
        <div className={step.status === 'learned' ? 'text-amber' : ''}>{step.name}</div>
        <p className="mb-1 text-muted">{step.description}</p>
        <BonusList bonuses={step.bonuses} />
      </div>
      {step.status === 'next' ? (
        <button
          type="button"
          disabled={!step.canLearn}
          aria-label={`Teach ${name} ${step.name} for ${price}`}
          onClick={() => onLearn(step.id)}
          className={`${BUTTON} shrink-0 ${step.canLearn ? 'border-amber text-amber' : ''}`}
        >
          {price}
        </button>
      ) : (
        <span className="shrink-0 px-2 py-1 text-muted">
          {STATUS_LABELS[step.status] ?? price}
        </span>
      )}
    </div>
  )
}
