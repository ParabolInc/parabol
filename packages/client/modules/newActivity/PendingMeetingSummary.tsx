import {cn} from '../../ui/cn'
import {Close} from '../../ui/icons'
import {PENDING_MEETING_MINUTES} from './meetingCalendarDays'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import type {PendingMeeting} from './pendingMeeting'

interface Props {
  pending: PendingMeeting
  teamName: string
  onClose: () => void
}

const PendingMeetingSummary = ({pending, teamName, onClose}: Props) => {
  const {type, templateName, healthTeamIds, start} = pending
  const {name: typeName, solid} = MEETING_TYPE_INFO[type]
  const end = start.add(PENDING_MEETING_MINUTES, 'minute')
  const teamLabel =
    type === 'teamHealth' && healthTeamIds.length > 1 ? `${healthTeamIds.length} teams` : teamName
  return (
    <div className='flex items-start gap-3'>
      <span className={cn('mt-1.5 size-3.5 shrink-0 rounded-sm', solid)} />
      <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
        <span className='font-semibold text-base'>{typeName}</span>
        <span className='text-fg-secondary text-sm'>
          {[templateName, teamLabel].filter(Boolean).join(' · ')}
        </span>
        <span className='text-sm'>
          {start.format('dddd, MMMM D')} · {start.format('h:mm')} – {end.format('h:mm A')}
        </span>
        <span className='text-fg-secondary text-xs'>Click another hour to move it.</span>
      </div>
      <button
        type='button'
        aria-label='Cancel'
        onClick={onClose}
        className='-mt-1 -mr-1 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-fg-secondary hover:bg-surface-hover'
      >
        <Close className='text-lg' />
      </button>
    </div>
  )
}

export default PendingMeetingSummary
