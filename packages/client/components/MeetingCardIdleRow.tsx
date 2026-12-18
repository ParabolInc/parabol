import type {MeetingTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'
import MeetingCardYourTurn from './MeetingCardYourTurn'

interface Props {
  idleLabel: string
  canRespond: boolean
  meetingId: string
  meetingName: string
  meetingType: MeetingTypeEnum
}

const MeetingCardIdleRow = (props: Props) => {
  const {idleLabel, canRespond, meetingId, meetingName, meetingType} = props
  return (
    <div className='flex min-h-8 items-center font-semibold text-[13px] text-fg-secondary'>
      {canRespond ? (
        <MeetingCardYourTurn
          meetingId={meetingId}
          meetingName={meetingName}
          meetingType={meetingType}
          label={idleLabel}
        />
      ) : (
        idleLabel
      )}
    </div>
  )
}

export default MeetingCardIdleRow
