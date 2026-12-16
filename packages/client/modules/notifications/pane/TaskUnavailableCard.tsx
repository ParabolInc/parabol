import {cn} from '../../../ui/cn'
import taskCardWidthClassName from '../../taskCard/components/TaskCard/taskCardWidthClassName'

export const TASK_UNAVAILABLE_MESSAGE = 'This task was deleted or is private'

const TaskUnavailableCard = () => (
  <div
    className={cn(
      'flex min-h-[120px]',
      taskCardWidthClassName,
      'items-center justify-center rounded bg-surface-well p-4 text-center text-fg-secondary text-sm leading-5 shadow-[inset_0_0_0_1px_var(--color-hairline-strong)]'
    )}
  >
    {TASK_UNAVAILABLE_MESSAGE}
  </div>
)

export default TaskUnavailableCard
