import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TeamHealthResponseDueContent_notification$key} from '~/__generated__/TeamHealthResponseDueContent_notification.graphql'
import getTeamHealthClosesAt from '../../../components/TeamHealth/getTeamHealthClosesAt'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: TeamHealthResponseDueContent_notification$key
  children: NotificationContentRender
}

const TeamHealthResponseDueContent = ({notification: notificationRef, children}: Props) => {
  const {meeting} = useFragment(
    graphql`
      fragment TeamHealthResponseDueContent_notification on NotifyTeamHealthResponseDue {
        meeting {
          id
          name
          scheduledEndTime
          team {
            name
          }
        }
      }
    `,
    notificationRef
  )
  return children({
    avatar: {kind: 'parabol'},
    message: (
      <>
        <b>{meeting.name}</b> for {meeting.team.name} closes{' '}
        {getTeamHealthClosesAt(meeting.scheduledEndTime)}
      </>
    ),
    place: meeting.team.name,
    action: {label: 'Share your responses', href: `/meet/${meeting.id}/respond`}
  })
}

export default TeamHealthResponseDueContent
