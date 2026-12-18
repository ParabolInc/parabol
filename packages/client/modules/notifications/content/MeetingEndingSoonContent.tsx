import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingEndingSoonContent_notification$key} from '~/__generated__/MeetingEndingSoonContent_notification.graphql'
import MeetingEndingSoonMessage from '../../../components/MeetingEndingSoonMessage'
import type {NotificationContentAction, NotificationContentRender} from './NotificationContent'

interface Props {
  notification: MeetingEndingSoonContent_notification$key
  children: NotificationContentRender
}

const MeetingEndingSoonContent = ({notification: notificationRef, children}: Props) => {
  const {meetingCount, meeting} = useFragment(
    graphql`
      fragment MeetingEndingSoonContent_notification on NotifyMeetingEndingSoon {
        meetingCount
        meeting {
          id
          name
          autoEndsAt
          endedAt
          team {
            name
          }
        }
      }
    `,
    notificationRef
  )
  const {id: meetingId, name, autoEndsAt, endedAt, team} = meeting
  const action: NotificationContentAction | null = endedAt
    ? null
    : meetingCount > 1
      ? {label: 'See your meetings', href: '/meetings'}
      : {label: 'Go to meeting', href: `/meet/${meetingId}`}
  return children({
    avatar: {kind: 'parabol'},
    message: (
      <MeetingEndingSoonMessage
        meetingName={name}
        teamName={team.name}
        meetingCount={meetingCount}
        autoEndsAt={autoEndsAt}
        endedAt={endedAt}
      />
    ),
    place: team.name,
    action
  })
}

export default MeetingEndingSoonContent
