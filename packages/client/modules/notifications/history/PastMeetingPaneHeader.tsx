import type {RefObject} from 'react'
import type {MeetingEndedByParabol_meeting$key} from '../../../__generated__/MeetingEndedByParabol_meeting.graphql'
import type {MeetingTypeEnum} from '../../../__generated__/SummarySheet_meeting.graphql'
import MeetingTypeIconTile from '../../../components/MeetingTypeIconTile'
import MeetingEndedByParabol from '../../activities/MeetingEndedByParabol'
import PaneHeaderFrame from '../pane/PaneHeaderFrame'
import getPastMeetingSubline from './getPastMeetingSubline'

interface Props {
  meetingType: MeetingTypeEnum
  meetingName: string
  teamName: string
  endedAt: string | null
  meetingRef: MeetingEndedByParabol_meeting$key
  memberCount: number
  eventCreatedAt: string
  headingRef: RefObject<HTMLHeadingElement | null>
}

const PastMeetingPaneHeader = (props: Props) => {
  const {
    meetingType,
    meetingName,
    teamName,
    endedAt,
    meetingRef,
    memberCount,
    eventCreatedAt,
    headingRef
  } = props
  return (
    <PaneHeaderFrame
      leading={
        <MeetingTypeIconTile
          meetingType={meetingType}
          className='size-10'
          iconClassName='text-xl'
        />
      }
      heading={
        <>
          <b>{meetingName}</b> with <b>{teamName}</b>
        </>
      }
      subline={
        <>
          {getPastMeetingSubline({meetingType, endedAt, memberCount}, eventCreatedAt, Date.now())}
          <MeetingEndedByParabol meeting={meetingRef} variant='full' className='mt-1' />
        </>
      }
      headingRef={headingRef}
    />
  )
}

export default PastMeetingPaneHeader
