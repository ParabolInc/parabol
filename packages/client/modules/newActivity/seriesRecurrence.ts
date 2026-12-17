import dayjs from 'dayjs'
import {RRule} from 'rrule'
import buildWeeklyRule from '../../components/Recurrence/buildWeeklyRule'
import {ALL_DAYS} from '../../utils/humanReadableRecurrenceRule'

export interface SeriesRecurrence {
  interval: number
  // rrule's weekday numbers, Monday first
  weekdays: readonly number[]
  // minutes after midnight on the rule's own clock
  minutes: number
  zone: string
  // the first meeting's date on the rule's own clock, which sets the weeks a series every few
  // weeks runs in
  startDate: string
}

const RRULE_WEEKDAYS = [RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR, RRule.SA, RRule.SU]

export const readSeriesRecurrence = (recurrenceRule: string): SeriesRecurrence | null => {
  try {
    const {dtstart, tzid, interval, byweekday} = RRule.fromString(recurrenceRule).options
    // rrule keeps DTSTART's wall clock in its UTC fields
    const wallClock = dayjs.utc(dtstart)
    return {
      interval: interval ?? 1,
      weekdays: [...(byweekday ?? [])].sort(),
      minutes: wallClock.hour() * 60 + wallClock.minute(),
      zone: tzid ?? 'UTC',
      startDate: wallClock.format('YYYY-MM-DD')
    }
  } catch {
    return null
  }
}

export const QUARTER_HOURS = Array.from({length: 96}, (_, idx) => idx * 15)

export const formatMinutes = (minutes: number) =>
  dayjs().startOf('day').add(minutes, 'minute').format('h:mm A')

export const writeSeriesRecurrence = (recurrence: SeriesRecurrence) => {
  const {interval, weekdays, minutes, zone, startDate} = recurrence
  const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
  const start = dayjs.tz(`${startDate} ${time}`, zone)
  const byweekday = weekdays.map((weekday) => RRULE_WEEKDAYS[weekday]!)
  return buildWeeklyRule(interval, byweekday, start, zone).toString()
}

export const describeWeekdays = (weekdays: readonly number[]) => {
  const days = ALL_DAYS.filter(({intVal}) => weekdays.includes(intVal))
  if (days.length === 1) return days[0]!.name
  if (days.length === 7) return 'every day'
  if (days.length === 5 && days.every(({isWeekday}) => isWeekday)) return 'weekdays'
  return days.map(({shortName}) => shortName).join(', ')
}
