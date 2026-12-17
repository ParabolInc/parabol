import dayjs, {type Dayjs} from 'dayjs'
import {RRule, type Weekday} from 'rrule'
import {toRRuleDateTime} from '../../shared/rruleUtil'

const RRULE_WEEKDAYS = [RRule.SU, RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR, RRule.SA]

const getRuleWeekdays = (recurrenceRule: string) => {
  const {byweekday} = RRule.parseString(recurrenceRule)
  if (byweekday === null || byweekday === undefined) return []
  return Array.isArray(byweekday) ? byweekday : [byweekday]
}

// a series that meets one day a week can move to another day; one that meets on several keeps them
export const canMoveSeriesDay = (recurrenceRule: string) =>
  getRuleWeekdays(recurrenceRule).length <= 1

// The rule a series gets when one of its meetings is dropped somewhere else. It's worked out on the
// rule's own clock, so the team keeps its time zone: one weekday moves with the drop, several keep
// their days and change only the time, and a series every 2 or 4 weeks runs in the week of the drop
const moveSeriesRule = (recurrenceRule: string, from: Dayjs, to: Dayjs) => {
  const options = RRule.parseString(recurrenceRule)
  if (!options.dtstart) return null
  const zone = options.tzid ?? 'UTC'
  // rrule keeps DTSTART's wall clock in its UTC fields
  const startDate = dayjs.utc(options.dtstart).format('YYYY-MM-DD')
  const fromInZone = from.tz(zone)
  const toInZone = to.tz(zone)
  const dayShift = dayjs
    .utc(toInZone.format('YYYY-MM-DD'))
    .diff(dayjs.utc(fromInZone.format('YYYY-MM-DD')), 'day')
  const isOneDay = getRuleWeekdays(recurrenceRule).length <= 1
  const nextDate = isOneDay
    ? dayjs.utc(startDate).add(dayShift, 'day').format('YYYY-MM-DD')
    : startDate
  const nextStart = dayjs.tz(`${nextDate} ${toInZone.format('HH:mm')}`, zone)
  const byweekday: Weekday[] | typeof options.byweekday = isOneDay
    ? [RRULE_WEEKDAYS[dayjs.utc(nextDate).day()]!]
    : options.byweekday
  const nextRule = new RRule({...options, dtstart: toRRuleDateTime(nextStart), byweekday})
  return nextRule.toString() === RRule.fromString(recurrenceRule).toString()
    ? null
    : nextRule.toString()
}

export default moveSeriesRule
