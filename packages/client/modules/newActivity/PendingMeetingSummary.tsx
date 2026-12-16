import {cn} from '../../ui/cn'
import {formatSlot} from './meetingCalendarDays'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import type {PendingMeeting} from './pendingMeeting'

interface Props {
  pending: PendingMeeting
  teamName: string
}

const PendingMeetingSummary = ({pending, teamName}: Props) => {
  const {type, templateName, healthTeamIds, start} = pending
  const {name: typeName, ink} = MEETING_TYPE_INFO[type]
  const teamLabel =
    type === 'teamHealth' && healthTeamIds.length > 1 ? `${healthTeamIds.length} teams` : teamName
  return (
    <>
      <div className='flex items-start gap-2'>
        <span className={cn('mt-1.5 size-2 shrink-0 rounded-full bg-current', ink)} />
        <span className='flex min-w-0 flex-col'>
          <span className='font-semibold text-sm'>{typeName}</span>
          <span className='text-fg-secondary text-xs'>
            {[templateName, teamLabel].filter(Boolean).join(' · ')}
          </span>
        </span>
      </div>
      <div className='flex flex-col gap-0.5'>
        <span className='text-fg-secondary text-xs'>When</span>
        <span className='text-sm'>{formatSlot(start)}</span>
        <span className='text-fg-secondary text-xs'>Click a free hour to move it.</span>
      </div>
    </>
  )
}

export default PendingMeetingSummary
