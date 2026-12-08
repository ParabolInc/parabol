import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PastMeetingRecap_timelineEvent$key} from '../../../__generated__/PastMeetingRecap_timelineEvent.graphql'
import CheckInMeetingRecap from '../../../components/CheckInMeetingRecap'
import PokerMeetingRecap from '../../../components/PokerMeetingRecap'
import RetroMeetingRecap from '../../../components/RetroMeetingRecap'
import StandupMeetingRecap from '../../../components/StandupMeetingRecap'
import TeamHealthMeetingRecap from '../../../components/TeamHealthMeetingRecap'
import NotificationPaneSection from '../pane/NotificationPaneSection'

interface Props {
  timelineEvent: PastMeetingRecap_timelineEvent$key
}

const PastMeetingRecap = ({timelineEvent: timelineEventRef}: Props) => {
  const timelineEvent = useFragment(
    graphql`
      fragment PastMeetingRecap_timelineEvent on TimelineEvent {
        ... on TimelineEventCompletedRetroMeeting @alias(as: "retroEvent") {
          meeting {
            ...RetroMeetingRecap_meeting
          }
        }
        ... on TimelineEventCompletedActionMeeting @alias(as: "checkInEvent") {
          meeting {
            ...CheckInMeetingRecap_meeting
          }
        }
        ... on TimelineEventTeamPromptComplete @alias(as: "standupEvent") {
          meeting {
            ...StandupMeetingRecap_meeting
          }
        }
        ... on TimelineEventPokerComplete @alias(as: "pokerEvent") {
          meeting {
            ...PokerMeetingRecap_meeting
          }
        }
        ... on TimelineEventTeamHealthComplete @alias(as: "teamHealthEvent") {
          id
        }
      }
    `,
    timelineEventRef
  )
  const {retroEvent, checkInEvent, standupEvent, pokerEvent, teamHealthEvent} = timelineEvent
  return (
    <NotificationPaneSection label='What happened'>
      <p className='m-0 text-fg-primary text-sm leading-[22px]'>
        {retroEvent && <RetroMeetingRecap meeting={retroEvent.meeting} />}
        {checkInEvent && <CheckInMeetingRecap meeting={checkInEvent.meeting} />}
        {standupEvent && <StandupMeetingRecap meeting={standupEvent.meeting} />}
        {pokerEvent && <PokerMeetingRecap meeting={pokerEvent.meeting} />}
        {teamHealthEvent && <TeamHealthMeetingRecap />}
      </p>
    </NotificationPaneSection>
  )
}

export default PastMeetingRecap
