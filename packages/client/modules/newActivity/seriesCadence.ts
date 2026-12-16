import {RRule} from 'rrule'
import {fromRRuleDateTime} from '../../shared/rruleUtil'
import {toHumanReadable} from '../../utils/humanReadableRecurrenceRule'

// the cadence text only knows weekly rules, which is all a schedule can make
const getSeriesCadence = (recurrenceRule: string) => {
  try {
    const rrule = RRule.fromString(recurrenceRule)
    return `${toHumanReadable(rrule)} at ${fromRRuleDateTime(rrule).local().format('h:mm A')}`
  } catch {
    return ''
  }
}

export default getSeriesCadence
