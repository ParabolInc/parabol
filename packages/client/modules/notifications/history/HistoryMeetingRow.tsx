import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {HistoryMeetingRow_timelineEvent$key} from '../../../__generated__/HistoryMeetingRow_timelineEvent.graphql'
import MeetingTypeIconTile from '../../../components/MeetingTypeIconTile'
import MeetingEndedByParabol from '../../activities/MeetingEndedByParabol'
import getNotificationRowElementId from '../getNotificationRowElementId'
import getNotificationRowLinkClassName from '../getNotificationRowLinkClassName'
import getSelectionSearch from '../getSelectionSearch'
import getHistoryMeetingLines from './getHistoryMeetingLines'

interface Props {
  timelineEvent: HistoryMeetingRow_timelineEvent$key
  isSelected: boolean
  now: number
  replace: boolean
}

const HistoryMeetingRow = ({timelineEvent: timelineEventRef, isSelected, now, replace}: Props) => {
  const timelineEvent = useFragment(
    graphql`
      fragment HistoryMeetingRow_timelineEvent on TimelineEvent {
        id
        createdAt
        eventTeam: team {
          name
        }
        ... on TimelineEventCompletedRetroMeeting {
          meeting {
            name
            meetingType
            ...MeetingEndedByParabol_meeting
            reflectionCount
            topicCount
            taskCount
          }
        }
        ... on TimelineEventCompletedActionMeeting {
          meeting {
            name
            meetingType
            ...MeetingEndedByParabol_meeting
            agendaItemCount
            commentCount
            taskCount
          }
        }
        ... on TimelineEventTeamPromptComplete {
          meeting {
            name
            meetingType
            ...MeetingEndedByParabol_meeting
            responseCount
            commentCount
            taskCount
          }
        }
        ... on TimelineEventPokerComplete {
          meeting {
            name
            meetingType
            ...MeetingEndedByParabol_meeting
            storyCount
            commentCount
          }
        }
        ... on TimelineEventTeamHealthComplete {
          meeting {
            name
            meetingType
            ...MeetingEndedByParabol_meeting
          }
        }
      }
    `,
    timelineEventRef
  )
  const {id, createdAt, eventTeam, meeting} = timelineEvent
  if (!meeting) return null
  const {placeLine, countsLine} = getHistoryMeetingLines(
    {...meeting, teamName: eventTeam?.name ?? null, createdAt},
    now
  )
  return (
    <Link
      id={getNotificationRowElementId(id)}
      to='/inbox/history'
      search={(prev) => ({...prev, ...getSelectionSearch({kind: 'meeting', id})})}
      replace={replace}
      aria-current={isSelected ? 'page' : undefined}
      className={getNotificationRowLinkClassName(isSelected)}
    >
      <MeetingTypeIconTile
        meetingType={meeting.meetingType}
        className='size-9'
        iconClassName='text-xl'
      />
      <div className='min-w-0 flex-1'>
        <div className='wrap-break-word text-sm leading-5'>{meeting.name}</div>
        <div className='mt-0.5 text-[13px] text-fg-secondary leading-[18px]'>
          <div className='wrap-break-word'>{placeLine}</div>
          {countsLine && <div className='wrap-break-word'>{countsLine}</div>}
          <MeetingEndedByParabol meeting={meeting} variant='short' />
        </div>
      </div>
    </Link>
  )
}

export default HistoryMeetingRow
