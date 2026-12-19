import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TimelineEventTeamPromptComplete_timelineEvent$key} from '../__generated__/TimelineEventTeamPromptComplete_timelineEvent.graphql'
import MeetingEndedByParabol from '../modules/activities/MeetingEndedByParabol'
import getMeetingSummaryLinkOptions from '../utils/meetings/getMeetingSummaryLinkOptions'
import meetingDiscussionLinks from '../utils/meetings/meetingDiscussionLinks'
import StandupMeetingRecap from './StandupMeetingRecap'
import StyledLink from './StyledLink'
import TimelineEventTitle from './TImelineEventTitle'
import TimelineEventBody from './TimelineEventBody'
import TimelineEventCard from './TimelineEventCard'

interface Props {
  timelineEvent: TimelineEventTeamPromptComplete_timelineEvent$key
}

const TimelineEventTeamPromptComplete = (props: Props) => {
  const {timelineEvent: timelineEventRef} = props
  const timelineEvent = useFragment(
    graphql`
      fragment TimelineEventTeamPromptComplete_timelineEvent on TimelineEventTeamPromptComplete {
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
          ...StandupMeetingRecap_meeting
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

  const {id: meetingId, name: meetingName, locked, organization, summaryPageId} = meeting
  const {name: teamName} = team
  const {id: orgId, viewerOrganizationUser} = organization
  const canUpgrade = !!viewerOrganizationUser
  const discussionLink = meetingDiscussionLinks.teamPrompt

  return (
    <TimelineEventCard
      iconName={locked && canUpgrade ? 'lock' : 'group_work'}
      timelineEvent={timelineEvent}
      title={<TimelineEventTitle>{`${meetingName} with ${teamName}`}</TimelineEventTitle>}
    >
      <TimelineEventBody>
        <MeetingEndedByParabol meeting={meeting} variant='full' className='mb-2' />
        <StandupMeetingRecap meeting={meeting} />
        <br />
        {locked ? (
          canUpgrade && (
            <>
              <StyledLink className='font-semibold' to='/me/organizations/$orgId' params={{orgId}}>
                Upgrade now
              </StyledLink>{' '}
              to see responses and discussion or review a summary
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

export default TimelineEventTeamPromptComplete
