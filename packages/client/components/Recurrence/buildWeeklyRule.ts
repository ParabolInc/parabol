import type {Dayjs} from 'dayjs'
import {Frequency, RRule, type Weekday} from 'rrule'
import {toRRuleDateTime} from '../../shared/rruleUtil'

// the rule a series repeats on, written the one way every editor of it writes it
const buildWeeklyRule = (
  interval: number,
  weekdays: readonly Weekday[],
  start: Dayjs,
  timeZone: string
) =>
  new RRule({
    freq: Frequency.WEEKLY,
    interval,
    byweekday: [...weekdays],
    dtstart: toRRuleDateTime(start),
    tzid: timeZone
  })

export default buildWeeklyRule
