import type {MeetingTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'
import MeetingCardYourTurn from './MeetingCardYourTurn'

const IDLE_LABEL = 'Gone idle'

interface Props {
  canRespond: boolean
  meetingId: string
  meetingName: string
  meetingType: MeetingTypeEnum
}

const MeetingCardIdleRow = (props: Props) => {
  const {canRespond, meetingId, meetingName, meetingType} = props
  return (
    <div className='flex min-h-8 items-center font-semibold text-[13px] text-fg-secondary'>
      {canRespond ? (
        <MeetingCardYourTurn
          meetingId={meetingId}
          meetingName={meetingName}
          meetingType={meetingType}
          label={IDLE_LABEL}
        />
      ) : (
        IDLE_LABEL
      )}
    </div>
  )
}

export default MeetingCardIdleRow
