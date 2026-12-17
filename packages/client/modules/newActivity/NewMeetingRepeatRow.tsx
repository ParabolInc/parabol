import type {Dayjs} from 'dayjs'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {CALENDAR_ROW_LEADING} from './meetingCalendarLayout'
import {canRepeat, getDefaultRecurrence, type MeetingRecurrence} from './pendingMeeting'
import SeriesRepeatEditor from './SeriesRepeatEditor'

interface Props {
  type: MeetingTypeEnum
  recurrence: MeetingRecurrence
  start: Dayjs
  canInvite: boolean
  onChange: (recurrence: MeetingRecurrence) => void
}

const toggleClassName =
  'ml-2 cursor-pointer border-0 bg-transparent p-0 font-semibold text-accent [font:inherit] hover:underline'

// The same sentence a series is edited with, its time set by where the block sits. A meeting that
// doesn't repeat is sent as a Google invite, so that choice needs Google Calendar
const NewMeetingRepeatRow = ({type, recurrence, start, canInvite, onChange}: Props) => {
  if (!canRepeat(type)) return <span className={CALENDAR_ROW_LEADING}>Doesn’t repeat</span>
  if (recurrence.interval === 0) {
    return (
      <span className={CALENDAR_ROW_LEADING}>
        Doesn’t repeat
        <button
          type='button'
          onClick={() => onChange(getDefaultRecurrence(type, start))}
          className={toggleClassName}
        >
          Repeat
        </button>
      </span>
    )
  }
  return (
    <span>
      <SeriesRepeatEditor
        isPlaced
        recurrence={{
          interval: recurrence.interval,
          weekdays: recurrence.weekdays,
          minutes: start.hour() * 60 + start.minute(),
          zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          startDate: start.format('YYYY-MM-DD')
        }}
        onCommit={({interval, weekdays}) => onChange({interval, weekdays})}
      />
      {canInvite && (
        <button
          type='button'
          onClick={() => onChange({interval: 0, weekdays: []})}
          className={toggleClassName}
        >
          Don’t repeat
        </button>
      )}
    </span>
  )
}

export default NewMeetingRepeatRow
