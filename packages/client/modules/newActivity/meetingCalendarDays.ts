import dayjs, {type Dayjs} from 'dayjs'

export const CALENDAR_START_HOUR = 8
export const CALENDAR_END_HOUR = 18
export const CALENDAR_HOUR_HEIGHT = 48
export const PENDING_MEETING_MINUTES = 60

const getMonday = (date: Dayjs) => date.startOf('day').subtract((date.day() + 6) % 7, 'day')

// Monday to Friday of one week and the next, moved a fortnight at a time
export const getCalendarDays = (fortnightOffset: number, now: Dayjs = dayjs()) => {
  const monday = getMonday(now).add(fortnightOffset * 14, 'day')
  return [0, 1, 2, 3, 4, 7, 8, 9, 10, 11].map((dayOffset) => monday.add(dayOffset, 'day'))
}

// rounding keeps a clock change from losing a day
export const getFortnightOffset = (date: Dayjs, now: Dayjs = dayjs()) =>
  Math.floor(Math.round(getMonday(date).diff(getMonday(now), 'day', true)) / 14)

export const formatCalendarRange = (days: readonly Dayjs[]) => {
  const first = days[0]
  const last = days[days.length - 1]
  if (!first || !last) return ''
  const lastFormat = first.month() === last.month() ? 'D, YYYY' : 'MMM D, YYYY'
  return `${first.format('MMM D')} to ${last.format(lastFormat)}`
}

// the next weekday at 10:00, where a meeting being scheduled is offered first
export const getDefaultMeetingSlot = (now: Dayjs = dayjs()) => {
  let day = now.add(1, 'day').startOf('day')
  while (day.day() === 0 || day.day() === 6) day = day.add(1, 'day')
  return day.hour(10)
}

// the calendar has no weekend columns, so a start that has passed or lands on a weekend here (a
// Friday evening in one zone is Saturday in another) moves to the next open slot
export const resolveMeetingStart = (start: Dayjs | null, now: Dayjs) =>
  start?.isAfter(now) && start.day() !== 0 && start.day() !== 6 ? start : getDefaultMeetingSlot(now)

export const formatSlot = (start: Dayjs) => start.format('ddd, MMM D [at] h:mm A')
