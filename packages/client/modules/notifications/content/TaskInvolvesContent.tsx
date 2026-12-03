import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TaskInvolvesContent_notification$key} from '~/__generated__/TaskInvolvesContent_notification.graphql'
import getTeamTasksPath from '../../../utils/getTeamTasksPath'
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
        }
      }
    `,
    notificationRef
  )
  const {preferredName, picture} = changeAuthor.user
  return children({
    avatar: {kind: 'person', name: preferredName, picture},
    message: (
      <>
        <b>{preferredName}</b> {involvement === 'MENTIONEE' ? 'mentioned you in' : 'assigned you'} a
        task on <b>{team.name}</b>
      </>
    ),
    place: team.name,
    action: task
      ? {label: `Open ${team.name}’s tasks`, href: getTeamTasksPath(team.id, task.tags)}
      : null
  })
}

export default TaskInvolvesContent
