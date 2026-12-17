import plural from '../../utils/plural'
import CalendarInlineSelect from './CalendarInlineSelect'
import {CALENDAR_ROW_LEADING} from './meetingCalendarLayout'
import {formatMinutes, QUARTER_HOURS, type SeriesRecurrence} from './seriesRecurrence'
import WeekdaysPicker from './WeekdaysPicker'
import WeeksIntervalInput from './WeeksIntervalInput'

interface Props {
  recurrence: SeriesRecurrence
  onCommit: (recurrence: SeriesRecurrence) => void
  // a meeting being placed takes its time from where its block is, and meets only on the days the
  // calendar shows
  isPlaced?: boolean
}

// "Every 2 weeks on Mon, Thu at 6:00 PM", each part changeable where it is. It reads the rule's
// own clock, and names that zone when it isn't the viewer's
const SeriesRepeatEditor = ({recurrence, onCommit, isPlaced = false}: Props) => {
  const {interval, weekdays, minutes, zone} = recurrence
  const viewerZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const zoneName =
    zone !== viewerZone &&
    new Intl.DateTimeFormat('en-US', {timeZone: zone, timeZoneName: 'long'})
      .formatToParts(new Date())
      .find(({type}) => type === 'timeZoneName')?.value
  const times = QUARTER_HOURS.includes(minutes) ? QUARTER_HOURS : [...QUARTER_HOURS, minutes]
  return (
    <span className={CALENDAR_ROW_LEADING}>
      Every{' '}
      <WeeksIntervalInput
        interval={interval}
        onCommit={(next) => onCommit({...recurrence, interval: next})}
      />{' '}
      {plural(interval, 'week')} on{' '}
      <WeekdaysPicker
        weekdays={weekdays}
        isWorkweekOnly={isPlaced}
        onCommit={(next) => onCommit({...recurrence, weekdays: next})}
      />{' '}
      at{' '}
      {isPlaced ? (
        formatMinutes(minutes)
      ) : (
        <CalendarInlineSelect
          label='Time it starts'
          value={String(minutes)}
          options={[...times]
            .sort((a, b) => a - b)
            .map((time) => ({value: String(time), label: formatMinutes(time)}))}
          onChange={(value) => onCommit({...recurrence, minutes: Number(value)})}
        />
      )}
      {zoneName && <span className='text-fg-secondary'> {zoneName}</span>}
    </span>
  )
}

export default SeriesRepeatEditor
