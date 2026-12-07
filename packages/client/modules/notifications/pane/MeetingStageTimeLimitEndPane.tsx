import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingStageTimeLimitEndPane_notification$key} from '../../../__generated__/MeetingStageTimeLimitEndPane_notification.graphql'
import MeetingCard from '../../../components/MeetingCard'
import useAtmosphere from '../../../hooks/useAtmosphere'
import getStageTimeLimitSummary from './getStageTimeLimitSummary'
import MeetingCardDetailsDrawer from './MeetingCardDetailsDrawer'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPaneSection from './NotificationPaneSection'
import StageTimeLimitDetails from './StageTimeLimitDetails'

interface Props {
  notification: MeetingStageTimeLimitEndPane_notification$key
}

const MeetingStageTimeLimitEndPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment MeetingStageTimeLimitEndPane_notification on NotificationMeetingStageTimeLimitEnd {
        createdAt
        meeting {
          meetingType
          endedAt
          facilitatorUserId
          meetingMembers {
            userId
          }
          phases {
            phaseType
            stages {
              isAsync
              startAt
              endAt
              isComplete
              readyUserIds
            }
          }
          ... on RetrospectiveMeeting {
            reflectionGroups {
              id
              reflections {
                id
              }
            }
          }
          ...MeetingCard_meeting
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const {viewerId} = useAtmosphere()
  const {createdAt, meeting} = notification
  const {meetingType, endedAt, facilitatorUserId, meetingMembers, phases, reflectionGroups} =
    meeting
  const isViewerFacilitator = facilitatorUserId === viewerId
  const summary = getStageTimeLimitSummary({
    meetingType,
    phases,
    notificationCreatedAt: createdAt,
    reflectionCount: reflectionGroups?.flatMap(({reflections}) => reflections).length ?? null,
    facilitatorUserId,
    meetingMemberUserIds: meetingMembers.map(({userId}) => userId),
    isMeetingEnded: !!endedAt
  })
  const {readyCount} = summary
  const summaryDetail = endedAt
    ? 'Meeting ended'
    : readyCount
      ? `${readyCount.readyTeammateCount} of ${readyCount.teammateCount} ready`
      : summary.endedStageLine
  return (
    <NotificationGenericPane
      notification={notification}
      place={isViewerFacilitator ? 'You’re the facilitator' : undefined}
    >
      <NotificationPaneSection label='Meeting'>
        <MeetingCardDetailsDrawer
          card={<MeetingCard meeting={meeting} />}
          summary={
            <>
              <b className='font-semibold'>Time’s up</b>
              {summaryDetail && <span className='text-fg-secondary'> · {summaryDetail}</span>}
            </>
          }
        >
          <StageTimeLimitDetails summary={summary} isViewerFacilitator={isViewerFacilitator} />
        </MeetingCardDetailsDrawer>
      </NotificationPaneSection>
    </NotificationGenericPane>
  )
}

export default MeetingStageTimeLimitEndPane
