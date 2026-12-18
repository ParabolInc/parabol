import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import NotificationAction from '~/components/NotificationAction'
import type {MeetingEndingSoon_notification$key} from '../__generated__/MeetingEndingSoon_notification.graphql'
import MeetingEndingSoonMessage from './MeetingEndingSoonMessage'
import NotificationTemplate from './NotificationTemplate'

interface Props {
  notification: MeetingEndingSoon_notification$key
}

const MeetingEndingSoon = (props: Props) => {
  const {notification: notificationRef} = props
  const notification = useFragment(
    graphql`
      fragment MeetingEndingSoon_notification on NotifyMeetingEndingSoon {
        ...NotificationTemplate_notification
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
  const navigate = useNavigate()
  const {meetingCount, meeting} = notification
  const {id: meetingId, name, autoEndsAt, endedAt, team} = meeting
  const goThere = () => {
    if (meetingCount > 1) navigate({to: '/meetings'})
    else navigate({to: '/meet/$meetingId', params: {meetingId}})
  }

  return (
    <NotificationTemplate
      message={
        <MeetingEndingSoonMessage
          meetingName={name}
          teamName={team.name}
          meetingCount={meetingCount}
          autoEndsAt={autoEndsAt}
          endedAt={endedAt}
        />
      }
      notification={notification}
      action={
        endedAt ? undefined : (
          <NotificationAction
            label={meetingCount > 1 ? 'See your meetings' : 'Go to meeting'}
            onClick={goThere}
          />
        )
      }
    />
  )
}

export default MeetingEndingSoon
