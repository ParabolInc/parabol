import dayjs, {type Dayjs} from 'dayjs'
import CalendarInlineSelect from './CalendarInlineSelect'
import {CALENDAR_ROW_LEADING} from './meetingCalendarLayout'
import {formatMinutes, QUARTER_HOURS} from './seriesRecurrence'

interface Props {
  start: Dayjs
  now: Dayjs
  onChange: (start: Dayjs) => void
}

const OFFERED_WEEKDAYS = 20

const minutesOf = (date: Dayjs) => date.hour() * 60 + date.minute()

// Where there's no grid to click, the day and time are picked here: any weekday in the next four
// weeks, at any quarter hour that hasn't passed
const MeetingSlotPicker = ({start, now, onChange}: Props) => {
  const nextQuarter = now.startOf('hour').add((Math.floor(now.minute() / 15) + 1) * 15, 'minute')
  const firstDay = nextQuarter.isSame(now, 'day')
    ? now.startOf('day')
    : now.add(1, 'day').startOf('day')
  const weekdays = Array.from({length: OFFERED_WEEKDAYS * 2}, (_, idx) => firstDay.add(idx, 'day'))
    .filter((day) => day.day() !== 0 && day.day() !== 6)
    .slice(0, OFFERED_WEEKDAYS)
  const days = weekdays.some((day) => day.isSame(start, 'day'))
    ? weekdays
    : [...weekdays, start.startOf('day')]
  const isToday = start.isSame(now, 'day')
  const times = QUARTER_HOURS.filter((minutes) => !isToday || minutes >= minutesOf(nextQuarter))
  const startMinutes = minutesOf(start)
  const shownTimes = times.includes(startMinutes)
    ? times
    : [...times, startMinutes].sort((a, b) => a - b)
  const moveTo = (day: Dayjs, minutes: number) => {
    const next = day.startOf('day').add(minutes, 'minute')
    onChange(next.isAfter(now) ? next : nextQuarter)
  }
  return (
    <span className={CALENDAR_ROW_LEADING}>
      <CalendarInlineSelect
        label='Day it starts'
        value={start.format('YYYY-MM-DD')}
        options={days.map((day) => ({
          value: day.format('YYYY-MM-DD'),
          label: day.format('ddd, MMM D')
        }))}
        onChange={(value) => moveTo(dayjs(value), startMinutes)}
      />
      {' at '}
      <CalendarInlineSelect
        label='Time it starts'
        value={String(startMinutes)}
        options={shownTimes.map((minutes) => ({
          value: String(minutes),
          label: formatMinutes(minutes)
        }))}
        onChange={(value) => moveTo(start, Number(value))}
      />
    </span>
  )
}

export default MeetingSlotPicker
