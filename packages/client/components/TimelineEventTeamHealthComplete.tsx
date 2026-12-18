import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TimelineEventTeamHealthComplete_timelineEvent$key} from '../__generated__/TimelineEventTeamHealthComplete_timelineEvent.graphql'
import MeetingEndedByParabol from '../modules/activities/MeetingEndedByParabol'
import getMeetingSummaryLinkOptions from '../utils/meetings/getMeetingSummaryLinkOptions'
import meetingDiscussionLinks from '../utils/meetings/meetingDiscussionLinks'
import StyledLink from './StyledLink'
import TeamHealthMeetingRecap from './TeamHealthMeetingRecap'
import TimelineEventTitle from './TImelineEventTitle'
import TimelineEventBody from './TimelineEventBody'
import TimelineEventCard from './TimelineEventCard'

interface Props {
  timelineEvent: TimelineEventTeamHealthComplete_timelineEvent$key
}

const TimelineEventTeamHealthComplete = (props: Props) => {
  const {timelineEvent: timelineEventRef} = props
  const timelineEvent = useFragment(
    graphql`
      fragment TimelineEventTeamHealthComplete_timelineEvent on TimelineEventTeamHealthComplete {
        ...TimelineEventCard_timelineEvent
        id
        meeting {
          id
          name
          locked
          summaryPageId
          ...MeetingEndedByParabol_meeting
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
  if (!meeting) {
    return null
  }

  const {id: meetingId, name: meetingName, locked, summaryPageId} = meeting
  const {name: teamName} = team
  const discussionLink = meetingDiscussionLinks.teamHealth

  return (
    <TimelineEventCard
      iconName={locked ? 'lock' : 'monitor_heart'}
      timelineEvent={timelineEvent}
      title={<TimelineEventTitle>{`${meetingName} with ${teamName}`}</TimelineEventTitle>}
    >
      <TimelineEventBody>
        <MeetingEndedByParabol meeting={meeting} variant='full' className='mb-2' />
        <TeamHealthMeetingRecap />
        <br />
        {!locked && (
          <>
            <StyledLink
              className='font-semibold'
              to='/meet/$meetingId/$'
              params={{meetingId, _splat: discussionLink.splat}}
            >
              {discussionLink.label}
            </StyledLink>
            {' or '}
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

export default TimelineEventTeamHealthComplete
