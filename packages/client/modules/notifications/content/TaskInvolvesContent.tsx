import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TaskInvolvesContent_notification$key} from '~/__generated__/TaskInvolvesContent_notification.graphql'
import {TaskStatus} from '../../../types/constEnums'
import getOpenTeamTasksAction from './getOpenTeamTasksAction'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: TaskInvolvesContent_notification$key
  children: NotificationContentRender
}

const TaskInvolvesContent = ({notification: notificationRef, children}: Props) => {
  const {involvement, changeAuthor, team, task} = useFragment(
    graphql`
      fragment TaskInvolvesContent_notification on NotifyTaskInvolves {
        involvement
        changeAuthor {
          user {
            preferredName
            picture
          }
        }
        team {
          id
          name
        }
        task {
          id
          tags
          status
        }
      }
    `,
    notificationRef
  )
  const {preferredName, picture} = changeAuthor.user
  return children({
    avatar: {kind: 'person', picture},
    message: (
      <>
        <b>{preferredName}</b> {involvement === 'MENTIONEE' ? 'mentioned you in' : 'assigned you'} a
        task on <b>{team.name}</b>
      </>
    ),
    place: team.name,
    action: task ? getOpenTeamTasksAction(team, task.tags) : null,
    resolvedLabel: task?.status === TaskStatus.DONE ? 'Marked done' : undefined
  })
}

export default TaskInvolvesContent
