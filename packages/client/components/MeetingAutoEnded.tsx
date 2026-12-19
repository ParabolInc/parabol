import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import NotificationAction from '~/components/NotificationAction'
import type {MeetingAutoEnded_notification$key} from '../__generated__/MeetingAutoEnded_notification.graphql'
import getMeetingSummaryLinkOptions from '../utils/meetings/getMeetingSummaryLinkOptions'
import MeetingAutoEndedMessage from './MeetingAutoEndedMessage'
import NotificationTemplate from './NotificationTemplate'

interface Props {
  notification: MeetingAutoEnded_notification$key
}

const MeetingAutoEnded = (props: Props) => {
  const {notification: notificationRef} = props
  const notification = useFragment(
    graphql`
      fragment MeetingAutoEnded_notification on NotifyMeetingAutoEnded {
        ...NotificationTemplate_notification
        meetingCount
        meeting {
          id
          name
          summaryPageId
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
  const {id: meetingId, name, summaryPageId, team} = meeting
  const readSummary = () => navigate(getMeetingSummaryLinkOptions(meetingId, summaryPageId))

  return (
    <NotificationTemplate
      message={
        <MeetingAutoEndedMessage
          meetingName={name}
          teamName={team.name}
          meetingCount={meetingCount}
          hasSummaryPage={!!summaryPageId}
        />
      }
      notification={notification}
      action={
        <NotificationAction
          label={meetingCount > 1 ? 'Read the summaries' : 'Read the summary'}
          onClick={readSummary}
        />
      }
    />
  )
}

export default MeetingAutoEnded
