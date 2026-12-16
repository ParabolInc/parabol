import type {TaskStatusEnum} from '~/__generated__/UpdateTaskMutation.graphql'
import getTaskStatusLabel from '../../../../utils/getTaskStatusLabel'

interface Props {
  status: TaskStatusEnum
  tags: readonly string[]
}

const TaskCardStatusLabel = (props: Props) => {
  const {status, tags} = props
  return (
    <span className='ml-1 font-semibold text-[11px] text-fg-secondary leading-4'>
      {getTaskStatusLabel(status, tags)}
    </span>
  )
}

export default TaskCardStatusLabel
