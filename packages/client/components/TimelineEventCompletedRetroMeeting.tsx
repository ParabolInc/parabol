import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TimelineEventCompletedRetroMeeting_timelineEvent$key} from '../__generated__/TimelineEventCompletedRetroMeeting_timelineEvent.graphql'
import MeetingEndedByParabol from '../modules/activities/MeetingEndedByParabol'
import getMeetingSummaryLinkOptions from '../utils/meetings/getMeetingSummaryLinkOptions'
import meetingDiscussionLinks from '../utils/meetings/meetingDiscussionLinks'
import RetroMeetingRecap from './RetroMeetingRecap'
import StyledLink from './StyledLink'
import TimelineEventTitle from './TImelineEventTitle'
import TimelineEventBody from './TimelineEventBody'
import TimelineEventCard from './TimelineEventCard'

interface Props {
  timelineEvent: TimelineEventCompletedRetroMeeting_timelineEvent$key
}

const TimelineEventCompletedRetroMeeting = (props: Props) => {
  const {timelineEvent: timelineEventRef} = props
  const timelineEvent = useFragment(
    graphql`
      fragment TimelineEventCompletedRetroMeeting_timelineEvent on TimelineEventCompletedRetroMeeting {
        ...TimelineEventCard_timelineEvent
        id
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
          ...RetroMeetingRecap_meeting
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
  const discussionLink = meetingDiscussionLinks.retrospective

  return (
    <TimelineEventCard
      iconName={locked && canUpgrade ? 'lock' : 'history'}
      timelineEvent={timelineEvent}
      title={<TimelineEventTitle>{`${meetingName} with ${teamName} Complete`}</TimelineEventTitle>}
    >
      <TimelineEventBody>
        <MeetingEndedByParabol meeting={meeting} variant='full' className='mb-2' />
        <RetroMeetingRecap meeting={meeting} />
        <br />
        {locked ? (
          canUpgrade && (
            <>
              <StyledLink className='font-semibold' to='/me/organizations/$orgId' params={{orgId}}>
                Upgrade now
              </StyledLink>{' '}
              to get access to the summary and discussion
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

export default TimelineEventCompletedRetroMeeting
