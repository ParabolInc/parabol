import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingStageTimeLimitEndContent_notification$key} from '~/__generated__/MeetingStageTimeLimitEndContent_notification.graphql'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: MeetingStageTimeLimitEndContent_notification$key
  children: NotificationContentRender
}

const MeetingStageTimeLimitEndContent = ({notification: notificationRef, children}: Props) => {
  const {meeting} = useFragment(
    graphql`
      fragment MeetingStageTimeLimitEndContent_notification on NotificationMeetingStageTimeLimitEnd {
        meeting {
          id
          name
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
        Your meeting <b>{meeting.name}</b> with <b>{meeting.team.name}</b> is ready to move forward
      </>
    ),
    place: meeting.team.name,
    action: {label: 'Go to meeting', href: `/meet/${meeting.id}`}
  })
}

export default MeetingStageTimeLimitEndContent
