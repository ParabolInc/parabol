import {Link} from '@tanstack/react-router'
import type {MeetingTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'
import {RecordVoiceOver} from '~/ui/icons'
import {Button} from '../ui/Button/Button'

interface Props {
  meetingId: string
  meetingName: string
  meetingType: MeetingTypeEnum
  label?: string
}

const MeetingCardYourTurn = (props: Props) => {
  const {meetingId, meetingName, meetingType, label} = props
  return (
    <div className='flex min-w-0 flex-1 items-center justify-between gap-2'>
      {label ? (
        <span>{label}</span>
      ) : (
        <span className='flex items-center gap-1'>
          <RecordVoiceOver className='text-[16px]' />
          Your turn
        </span>
      )}
      <Button
        asChild
        variant='dialogPrimary'
        size='sm'
        className='focus-visible:outline-2 focus-visible:outline-accent-strong focus-visible:outline-solid focus-visible:outline-offset-2'
      >
        {meetingType === 'teamHealth' ? (
          <Link
            to='/meet/$meetingId/$'
            params={{meetingId, _splat: 'respond'}}
            aria-label={`Respond to ${meetingName}`}
          >
            Respond
          </Link>
        ) : (
          <Link to='/meet/$meetingId' params={{meetingId}} aria-label={`Respond to ${meetingName}`}>
            Respond
          </Link>
        )}
      </Button>
    </div>
  )
}

export default MeetingCardYourTurn
