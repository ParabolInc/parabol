import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingAutoEndedContent_notification$key} from '~/__generated__/MeetingAutoEndedContent_notification.graphql'
import MeetingAutoEndedMessage from '../../../components/MeetingAutoEndedMessage'
import getMeetingSummaryLinkOptions from '../../../utils/meetings/getMeetingSummaryLinkOptions'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: MeetingAutoEndedContent_notification$key
  children: NotificationContentRender
}

const MeetingAutoEndedContent = ({notification: notificationRef, children}: Props) => {
  const {meetingCount, meeting} = useFragment(
    graphql`
      fragment MeetingAutoEndedContent_notification on NotifyMeetingAutoEnded {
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
  const {id: meetingId, name, summaryPageId, team} = meeting
  return children({
    avatar: {kind: 'parabol'},
    message: (
      <MeetingAutoEndedMessage
        meetingName={name}
        teamName={team.name}
        meetingCount={meetingCount}
        hasSummaryPage={!!summaryPageId}
      />
    ),
    place: team.name,
    action: {
      label: meetingCount > 1 ? 'Read the summaries' : 'Read the summary',
      onAct: () => navigate(getMeetingSummaryLinkOptions(meetingId, summaryPageId))
    }
  })
}

export default MeetingAutoEndedContent
