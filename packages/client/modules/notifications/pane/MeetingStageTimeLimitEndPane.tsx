import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingStageTimeLimitEndPane_notification$key} from '../../../__generated__/MeetingStageTimeLimitEndPane_notification.graphql'
import MeetingCard from '../../../components/MeetingCard'
import useAtmosphere from '../../../hooks/useAtmosphere'
import Info from '../../../ui/icons/Info'
import getStageTimeLimitSummary from './getStageTimeLimitSummary'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPaneNote from './NotificationPaneNote'
import NotificationPaneSection from './NotificationPaneSection'
import paneMeetingCardClassName from './paneMeetingCardClassName'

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
  const {details, nextPhaseLabel} = getStageTimeLimitSummary({
    meetingType,
    phases,
    notificationCreatedAt: createdAt,
    reflectionCount: reflectionGroups?.flatMap(({reflections}) => reflections).length ?? null,
    facilitatorUserId,
    meetingMemberUserIds: meetingMembers.map(({userId}) => userId),
    isMeetingEnded: !!endedAt
  })
  return (
    <NotificationGenericPane
      notification={notification}
      place={isViewerFacilitator ? 'You’re the facilitator' : undefined}
    >
      <NotificationPaneSection label='Meeting'>
        <div className='flex flex-wrap items-start gap-6'>
          <div className={paneMeetingCardClassName}>
            <MeetingCard meeting={meeting} />
          </div>
          <p className='m-0 min-w-55 flex-1 pt-1 text-fg-secondary text-sm leading-[22px]'>
            <b className='font-semibold text-fg-primary'>Time’s up.</b>
            {details && ` ${details}`}
          </p>
        </div>
      </NotificationPaneSection>
      {isViewerFacilitator && nextPhaseLabel && (
        <NotificationPaneNote icon={Info} className='mt-6'>
          Nothing moves on by itself. Move to {nextPhaseLabel} when you’re ready.
        </NotificationPaneNote>
      )}
    </NotificationGenericPane>
  )
}

export default MeetingStageTimeLimitEndPane
