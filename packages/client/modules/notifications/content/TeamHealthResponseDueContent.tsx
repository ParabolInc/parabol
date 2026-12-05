import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TeamHealthResponseDueContent_notification$key} from '~/__generated__/TeamHealthResponseDueContent_notification.graphql'
import getTeamHealthClosesAt from '../../../components/TeamHealth/getTeamHealthClosesAt'
import type {NotificationContentAction, NotificationContentRender} from './NotificationContent'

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
          isViewerComplete
          endedAt
          team {
            name
          }
        }
      }
    `,
    notificationRef
  )
  const {id: meetingId, isViewerComplete, endedAt} = meeting
  const isClosed = !!endedAt
  const cycleAction: NotificationContentAction = isClosed
    ? {
        label: 'See Team Health responses',
        shortLabel: 'See Health responses',
        href: `/meet/${meetingId}/result/1`
      }
    : {label: 'Share your responses', href: `/meet/${meetingId}/respond`}
  const respondedSentence = isClosed
    ? 'You’ve responded.'
    : 'You’ve responded. Results show when it closes.'
  const closingVerb = isClosed ? 'closed' : 'closes'
  const closingTime = getTeamHealthClosesAt(isClosed ? endedAt : meeting.scheduledEndTime)
  return children({
    avatar: {kind: 'parabol'},
    message: (
      <>
        <b>{meeting.name}</b> for {meeting.team.name} {closingVerb} {closingTime}
      </>
    ),
    place: meeting.team.name,
    action: cycleAction,
    resolvedLabel: isViewerComplete ? 'Responded' : undefined,
    resolvedSentence: isViewerComplete ? respondedSentence : undefined
  })
}

export default TeamHealthResponseDueContent
