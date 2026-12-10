import graphql from 'babel-plugin-relay/macro'
import {Suspense} from 'react'
import {useFragment} from 'react-relay'
import type {TimelineEvent_timelineEvent$key} from '../__generated__/TimelineEvent_timelineEvent.graphql'
import DelayUnmount from './DelayUnmount'
import TimelineEventCompletedActionMeeting from './TimelineEventCompletedActionMeeting'
import TimelineEventCompletedRetroMeeting from './TimelineEventCompletedRetroMeeting'
import TimelineEventJoinedParabol from './TimelineEventJoinedParabol'
import TimelineEventMock from './TimelineEventMock'
import TimelineEventPokerComplete from './TimelineEventPokerComplete'
import TimelineEventTeamCreated from './TimelineEventTeamCreated'
import TimelineEventTeamHealthComplete from './TimelineEventTeamHealthComplete'
import TimelineEventTeamPromptComplete from './TimelineEventTeamPromptComplete'

interface Props {
  timelineEvent: TimelineEvent_timelineEvent$key
}

function TimelineEvent(props: Props) {
  const {timelineEvent: timelineEventRef} = props
  const timelineEvent = useFragment(
    graphql`
      fragment TimelineEvent_timelineEvent on TimelineEvent {
        ...TimelineEventJoinedParabol_timelineEvent @alias
        ...TimelineEventTeamCreated_timelineEvent @alias
        ...TimelineEventCompletedRetroMeeting_timelineEvent @alias
        ...TimelineEventCompletedActionMeeting_timelineEvent @alias
        ...TimelineEventPokerComplete_timelineEvent @alias
        ...TimelineEventTeamPromptComplete_timelineEvent @alias
        ...TimelineEventTeamHealthComplete_timelineEvent @alias
        __typename
      }
    `,
    timelineEventRef
  )
  const renderEvent = () => {
    if (!timelineEvent) return null
    const {
      TimelineEventJoinedParabol_timelineEvent: joinedParabol,
      TimelineEventTeamCreated_timelineEvent: teamCreated,
      TimelineEventCompletedRetroMeeting_timelineEvent: retroComplete,
      TimelineEventCompletedActionMeeting_timelineEvent: actionComplete,
      TimelineEventPokerComplete_timelineEvent: pokerComplete,
      TimelineEventTeamPromptComplete_timelineEvent: teamPromptComplete,
      TimelineEventTeamHealthComplete_timelineEvent: teamHealthComplete
    } = timelineEvent
    if (joinedParabol) return <TimelineEventJoinedParabol timelineEvent={joinedParabol} />
    if (teamCreated) return <TimelineEventTeamCreated timelineEvent={teamCreated} />
    if (retroComplete) return <TimelineEventCompletedRetroMeeting timelineEvent={retroComplete} />
    if (actionComplete)
      return <TimelineEventCompletedActionMeeting timelineEvent={actionComplete} />
    if (pokerComplete) return <TimelineEventPokerComplete timelineEvent={pokerComplete} />
    if (teamPromptComplete)
      return <TimelineEventTeamPromptComplete timelineEvent={teamPromptComplete} />
    if (teamHealthComplete)
      return <TimelineEventTeamHealthComplete timelineEvent={teamHealthComplete} />
    return null
  }
  return (
    <DelayUnmount unmountAfter={500}>
      <Suspense fallback={<TimelineEventMock />}>{renderEvent()}</Suspense>
    </DelayUnmount>
  )
}

export default TimelineEvent
