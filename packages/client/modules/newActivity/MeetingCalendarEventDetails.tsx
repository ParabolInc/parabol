import {Link} from '@tanstack/react-router'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {Lock} from '../../ui/icons'
import type {CalendarEvent} from './meetingCalendarEvents'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import getSeriesCadence from './seriesCadence'

interface Props {
  event: CalendarEvent
  onEditSeries: (seriesId: string) => void
}

const formatWhen = ({start, end, meetingId}: CalendarEvent) =>
  meetingId
    ? `In progress since ${start.format('ddd, MMM D [at] h:mm A')}`
    : `${start.format('dddd, MMMM D')} · ${start.format('h:mm')} – ${end.format('h:mm A')}`

const MeetingCalendarEventDetails = ({event, onEditSeries}: Props) => {
  const {meetingType, title, teamName, meetingId, series} = event
  const {name: typeName, solid} = MEETING_TYPE_INFO[meetingType]
  return (
    <div className='flex w-80 flex-col gap-4 p-4'>
      <div className='flex items-start gap-3'>
        <span className={cn('mt-1.5 size-3.5 shrink-0 rounded-sm', solid)} />
        <div className='flex min-w-0 flex-col gap-0.5'>
          <span className='font-semibold text-base text-fg-primary'>{title}</span>
          <span className='text-fg-secondary text-sm'>{formatWhen(event)}</span>
          {series && (
            <span className='text-fg-secondary text-sm'>
              {getSeriesCadence(series.recurrenceRule)}
            </span>
          )}
          <span className='text-fg-secondary text-sm'>
            {typeName} · {teamName}
          </span>
        </div>
      </div>
      {series && !series.canAdmin && (
        <p className='m-0 flex items-start gap-2 rounded-md bg-surface-well px-3 py-2 text-fg-secondary text-sm'>
          <Lock className='mt-0.5 size-4 shrink-0' />
          {series.ownerName
            ? `Only ${series.ownerName} or an admin or billing leader of ${series.orgName} can change when this repeats.`
            : `Only an admin or billing leader of ${series.orgName} can change when this repeats.`}
        </p>
      )}
      {(meetingId || series?.canAdmin) && (
        <div className='flex justify-end gap-2'>
          {series?.canAdmin && (
            <Button variant='outline' size='sm' onClick={() => onEditSeries(series.id)}>
              Edit recurrence settings
            </Button>
          )}
          {meetingId && (
            <Button variant='primary' size='sm' asChild>
              <Link to='/meet/$meetingId' params={{meetingId}}>
                Join meeting
              </Link>
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

export default MeetingCalendarEventDetails
