import {Suspense} from 'react'
import taskFooterTeamAssigneeMenuQuery, {
  type TaskFooterTeamAssigneeMenuQuery
} from '~/__generated__/TaskFooterTeamAssigneeMenuQuery.graphql'
import MockFieldList from '../../../components/MockFieldList'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import type {UseTaskChild} from '../../../hooks/useTaskChildFocus'
import {MenuContent} from '../../../ui/Menu/MenuContent'
import pickerMenuContentClassName from '../../../ui/Menu/pickerMenuContentClassName'
import TaskFooterTeamAssigneeMenu, {
  type PendingTeamAssignment
} from './TaskCardAssignMenu/TaskFooterTeamAssigneeMenu'

interface Props {
  task: any
  useTaskChild: UseTaskChild
  onRequestIntegration: (pending: PendingTeamAssignment) => void
}

const TaskFooterTeamAssigneeMenuRoot = (props: Props) => {
  const {task, useTaskChild, onRequestIntegration} = props
  useTaskChild('teamAssignee')
  const queryRef = useQueryLoaderNow<TaskFooterTeamAssigneeMenuQuery>(
    taskFooterTeamAssigneeMenuQuery,
    {}
  )
  if (!queryRef) return null
  return (
    <MenuContent align='start' sideOffset={4} className={pickerMenuContentClassName}>
      <Suspense fallback={<MockFieldList />}>
        <TaskFooterTeamAssigneeMenu
          queryRef={queryRef}
          task={task}
          onRequestIntegration={onRequestIntegration}
        />
      </Suspense>
    </MenuContent>
  )
}

export default TaskFooterTeamAssigneeMenuRoot
