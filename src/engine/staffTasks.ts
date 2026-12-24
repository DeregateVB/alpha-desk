import { STAFF_TASKS, STAFF_TYPES } from '../data/staffTypes'
import type { StaffTaskId } from '../types/game'
import { isOn } from './switches'

/** Who does what. The rest of the engine asks here and never names a type of employee. */

/** Whether anyone in the game may do it now. For tasks that a stage hands to whoever leads. */
export const isTaskOn = (task: StaffTaskId): boolean => isOn('task', task)

const getTasks = (type: string): readonly StaffTaskId[] =>
  Object.hasOwn(STAFF_TYPES, type) ? (STAFF_TYPES[type]?.tasks ?? []) : []

/** Whether it is the work of this type, by role in the office or job in a company. */
export const canDo = ({ role }: { role: string }, task: StaffTaskId): boolean =>
  getTasks(role).includes(task) && isTaskOn(task)

/** What nobody else can do. Empty for a type that still needs something of its own. */
export const getSpecialTasks = (type: string): StaffTaskId[] =>
  getTasks(type).filter((task) => STAFF_TASKS[task].isSpecial)
