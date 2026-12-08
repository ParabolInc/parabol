import type {MeetingTypeEnum} from '../../../__generated__/SummarySheet_meeting.graphql'
import MeetingTypeIconTile from '../../../components/MeetingTypeIconTile'
import PaneHeaderFrame from '../pane/PaneHeaderFrame'
import getPastMeetingSubline from './getPastMeetingSubline'

interface Props {
  meetingType: MeetingTypeEnum
  meetingName: string
  teamName: string
  endedAt: string | null
  memberCount: number
  eventCreatedAt: string
}

const PastMeetingPaneHeader = (props: Props) => {
  const {meetingType, meetingName, teamName, endedAt, memberCount, eventCreatedAt} = props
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
      subline={getPastMeetingSubline(
        {meetingType, endedAt, memberCount},
        eventCreatedAt,
        Date.now()
      )}
    />
  )
}

export default PastMeetingPaneHeader
