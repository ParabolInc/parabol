import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TimelineEventCompletedActionMeeting_timelineEvent$key} from '../__generated__/TimelineEventCompletedActionMeeting_timelineEvent.graphql'
import MeetingEndedByParabol from '../modules/activities/MeetingEndedByParabol'
import getMeetingSummaryLinkOptions from '../utils/meetings/getMeetingSummaryLinkOptions'
import meetingDiscussionLinks from '../utils/meetings/meetingDiscussionLinks'
import CheckInMeetingRecap from './CheckInMeetingRecap'
import StyledLink from './StyledLink'
import TimelineEventTitle from './TImelineEventTitle'
import TimelineEventBody from './TimelineEventBody'
import TimelineEventCard from './TimelineEventCard'

interface Props {
  timelineEvent: TimelineEventCompletedActionMeeting_timelineEvent$key
}

const TimelineEventCompletedActionMeeting = (props: Props) => {
  const {timelineEvent: timelineEventRef} = props
  const timelineEvent = useFragment(
    graphql`
      fragment TimelineEventCompletedActionMeeting_timelineEvent on TimelineEventCompletedActionMeeting {
        ...TimelineEventCard_timelineEvent
        id
        type
        meeting {
          id
          name
          locked
          organization {
            id
            viewerOrganizationUser {
              id
            }
          }
          summaryPageId
          ...MeetingEndedByParabol_meeting
          ...CheckInMeetingRecap_meeting
        }
        team {
          id
          name
        }
      }
    `,
    timelineEventRef
  )
  const {meeting, team} = timelineEvent
  const {id: meetingId, name: meetingName, locked, organization, summaryPageId} = meeting
  const {name: teamName} = team
  const {id: orgId, viewerOrganizationUser} = organization
  const canUpgrade = !!viewerOrganizationUser
  const discussionLink = meetingDiscussionLinks.action

  return (
    <TimelineEventCard
      iconName={locked && canUpgrade ? 'lock' : 'change_history'}
      timelineEvent={timelineEvent}
      title={<TimelineEventTitle>{`${meetingName} with ${teamName} Complete`}</TimelineEventTitle>}
    >
      <TimelineEventBody>
        <MeetingEndedByParabol meeting={meeting} variant='full' className='mb-2' />
        <CheckInMeetingRecap meeting={meeting} />
        <br />
        {locked ? (
          canUpgrade && (
            <>
              <StyledLink className='font-semibold' to='/me/organizations/$orgId' params={{orgId}}>
                Upgrade now
              </StyledLink>{' '}
              to see the discussion in your meeting or review a summary
            </>
          )
        ) : (
          <>
            <StyledLink
              className='font-semibold'
              to='/meet/$meetingId/$'
              params={{meetingId, _splat: discussionLink.splat}}
            >
              {discussionLink.label}
            </StyledLink>
            {' in your meeting or '}
            <StyledLink
              className='font-semibold'
              {...getMeetingSummaryLinkOptions(meetingId, summaryPageId)}
            >
              review a summary
            </StyledLink>
          </>
        )}
      </TimelineEventBody>
    </TimelineEventCard>
  )
}

export default TimelineEventCompletedActionMeeting
