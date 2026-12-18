import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TimelineEventPokerComplete_timelineEvent$key} from '../__generated__/TimelineEventPokerComplete_timelineEvent.graphql'
import MeetingEndedByParabol from '../modules/activities/MeetingEndedByParabol'
import getMeetingSummaryLinkOptions from '../utils/meetings/getMeetingSummaryLinkOptions'
import meetingDiscussionLinks from '../utils/meetings/meetingDiscussionLinks'
import CardsSVG from './CardsSVG'
import PokerMeetingRecap from './PokerMeetingRecap'
import StyledLink from './StyledLink'
import TimelineEventTitle from './TImelineEventTitle'
import TimelineEventBody from './TimelineEventBody'
import TimelineEventCard from './TimelineEventCard'

interface Props {
  timelineEvent: TimelineEventPokerComplete_timelineEvent$key
}

const TimelineEventPokerComplete = (props: Props) => {
  const {timelineEvent: timelineEventRef} = props
  const timelineEvent = useFragment(
    graphql`
      fragment TimelineEventPokerComplete_timelineEvent on TimelineEventPokerComplete {
        ...TimelineEventCard_timelineEvent
        id
        meeting {
          id
          name
          phases {
            phaseType
            ... on EstimatePhase {
              stages {
                id
              }
            }
          }
          locked
          organization {
            id
            viewerOrganizationUser {
              id
            }
          }
          summaryPageId
          ...MeetingEndedByParabol_meeting
          ...PokerMeetingRecap_meeting
        }
        team {
          id
          name
          orgId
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
  const discussionLink = meetingDiscussionLinks.poker
  return (
    <TimelineEventCard
      IconSVG={locked && canUpgrade ? undefined : <CardsSVG />}
      iconName={locked && canUpgrade ? 'lock' : undefined}
      timelineEvent={timelineEvent}
      title={<TimelineEventTitle>{`${meetingName} with ${teamName} Complete`}</TimelineEventTitle>}
    >
      <TimelineEventBody>
        <MeetingEndedByParabol meeting={meeting} variant='full' className='mb-2' />
        <PokerMeetingRecap meeting={meeting} />
        <br />
        {locked ? (
          canUpgrade && (
            <>
              <StyledLink className='font-semibold' to='/me/organizations/$orgId' params={{orgId}}>
                Upgrade now
              </StyledLink>{' '}
              to get access to the estimates and summary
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

export default TimelineEventPokerComplete
