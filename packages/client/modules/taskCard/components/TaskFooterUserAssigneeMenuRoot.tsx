import graphql from 'babel-plugin-relay/macro'
import {Suspense} from 'react'
import {useFragment} from 'react-relay'
import taskFooterUserAssigneeMenuQuery, {
  type TaskFooterUserAssigneeMenuQuery
} from '../../../__generated__/TaskFooterUserAssigneeMenuQuery.graphql'
import type {TaskFooterUserAssigneeMenuRoot_task$key} from '../../../__generated__/TaskFooterUserAssigneeMenuRoot_task.graphql'
import type {AreaEnum} from '../../../__generated__/UpdateTaskMutation.graphql'
import useAtmosphere from '../../../hooks/useAtmosphere'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import type {UseTaskChild} from '../../../hooks/useTaskChildFocus'
import UpdateTaskMutation from '../../../mutations/UpdateTaskMutation'
import {Loader} from '../../../utils/relay/renderLoader'
import TaskFooterUserAssigneeMenu, {
  type AssigneeUser
} from './TaskCardAssignMenu/TaskFooterUserAssigneeMenu'

interface Props {
  area: string
  task: TaskFooterUserAssigneeMenuRoot_task$key
  useTaskChild: UseTaskChild
}

const TaskFooterUserAssigneeMenuRoot = (props: Props) => {
  const {area, task: taskRef, useTaskChild} = props
  const task = useFragment(
    graphql`
      fragment TaskFooterUserAssigneeMenuRoot_task on Task {
        id
        userId
        team {
          id
        }
      }
    `,
    taskRef
  )
  const {id: taskId, userId, team} = task
  const {id: teamId} = team
  const atmosphere = useAtmosphere()
  useTaskChild('userAssignee')
  const queryRef = useQueryLoaderNow<TaskFooterUserAssigneeMenuQuery>(
    taskFooterUserAssigneeMenuQuery,
    {teamId}
  )
  const assign = (user: AssigneeUser) => {
    UpdateTaskMutation(
      atmosphere,
      {updatedTask: {id: taskId, userId: user.id}, area: area as AreaEnum},
      {}
    )
  }
  return (
    <Suspense fallback={<Loader />}>
      {queryRef && (
        <TaskFooterUserAssigneeMenu
          queryRef={queryRef}
          ownerId={userId ?? null}
          onAssign={assign}
        />
      )}
    </Suspense>
  )
}

export default TaskFooterUserAssigneeMenuRoot
