import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TimelineEventTeamCreated_timelineEvent$key} from '../__generated__/TimelineEventTeamCreated_timelineEvent.graphql'
import StyledLink from './StyledLink'
import TimelineEventTitle from './TImelineEventTitle'
import TimelineEventBody from './TimelineEventBody'
import TimelineEventCard from './TimelineEventCard'

interface Props {
  timelineEvent: TimelineEventTeamCreated_timelineEvent$key
}

const TimelineEventTeamCreated = (props: Props) => {
  const {timelineEvent: timelineEventRef} = props
  const timelineEvent = useFragment(
    graphql`
      fragment TimelineEventTeamCreated_timelineEvent on TimelineEventTeamCreated {
        ...TimelineEventCard_timelineEvent
        id
        team {
          id
          isArchived
          name
        }
      }
    `,
    timelineEventRef
  )
  const {team} = timelineEvent
  const {id: teamId, name: teamName, isArchived} = team
  return (
    <TimelineEventCard
      iconName='group_add'
      timelineEvent={timelineEvent}
      title={<TimelineEventTitle>{`You created ${teamName}`}</TimelineEventTitle>}
    >
      <TimelineEventBody>
        {isArchived ? (
          'But now it is archived. What a wild ride!'
        ) : (
          <>
            {'Visit your '}
            <StyledLink
              className='font-semibold'
              to='/team/$teamId/tasks'
              params={{teamId}}
              // a team's tasks can be large, and the pointer often rests here while reading the timeline
              preload={false}
            >
              team dashboard
            </StyledLink>
          </>
        )}
      </TimelineEventBody>
    </TimelineEventCard>
  )
}

export default TimelineEventTeamCreated
