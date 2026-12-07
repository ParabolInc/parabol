import graphql from 'babel-plugin-relay/macro'
import {lazy, Suspense} from 'react'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {TaskInvolvesPane_notification$key} from '../../../__generated__/TaskInvolvesPane_notification.graphql'
import useAtmosphere from '../../../hooks/useAtmosphere'
import useFocusRescue from '../../../hooks/useFocusRescue'
import {TaskStatus} from '../../../types/constEnums'
import isTaskArchived from '../../../utils/isTaskArchived'
import getOpenTeamTasksAction from '../content/getOpenTeamTasksAction'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPaneAction from './NotificationPaneAction'
import NotificationPaneSection from './NotificationPaneSection'
import TaskCreatedInNote from './TaskCreatedInNote'
import TaskMarkDoneButton from './TaskMarkDoneButton'
import TaskUnavailableCard from './TaskUnavailableCard'

const NullableTask = lazy(
  () =>
    import(/* webpackChunkName: 'NullableTask' */ '../../../components/NullableTask/NullableTask')
)

interface Props {
  notification: TaskInvolvesPane_notification$key
}

const TaskInvolvesPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment TaskInvolvesPane_notification on NotifyTaskInvolves {
        id
        team {
          id
          name
        }
        task {
          id
          status
          tags
          userId
          ...NullableTask_task
          ...TaskCreatedInNote_task
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const atmosphere = useAtmosphere()
  const {id, team, task} = notification
  const isTaskDone = task?.status === TaskStatus.DONE
  const isMarkDoneOffered =
    !!task && !isTaskDone && !isTaskArchived(task.tags) && task.userId === atmosphere.viewerId
  const resolvedLineRef = useFocusRescue<HTMLDivElement>(isMarkDoneOffered)
  const markDoneButtonRef = useFocusRescue<HTMLButtonElement>(isTaskDone)
  const forgetDeletedTask = () => {
    commitLocalUpdate(atmosphere, (store) => {
      store.get(id)?.setValue(null, 'task')
    })
  }
  const secondaryAction = !task ? null : isTaskDone ? (
    <NotificationPaneAction notificationId={id} action={getOpenTeamTasksAction(team, task.tags)} />
  ) : isMarkDoneOffered ? (
    <TaskMarkDoneButton taskId={task.id} notificationId={id} buttonRef={markDoneButtonRef} />
  ) : null
  return (
    <NotificationGenericPane
      notification={notification}
      place={null}
      secondaryAction={secondaryAction}
      resolvedLineRef={resolvedLineRef}
    >
      <Suspense fallback={null}>
        <NotificationPaneSection label='Task'>
          {task ? (
            <NullableTask
              area='userDash'
              task={task}
              showStatusLabel
              onDelete={forgetDeletedTask}
            />
          ) : (
            <TaskUnavailableCard />
          )}
        </NotificationPaneSection>
        {task && <TaskCreatedInNote task={task} />}
      </Suspense>
    </NotificationGenericPane>
  )
}

export default TaskInvolvesPane
