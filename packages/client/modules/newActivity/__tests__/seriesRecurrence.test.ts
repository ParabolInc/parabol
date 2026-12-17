import dayjs from 'dayjs'
import {RRule} from 'rrule'
import buildWeeklyRule from '../../../components/Recurrence/buildWeeklyRule'
import {fromRRuleDateTime} from '../../../shared/rruleUtil'
import {readSeriesRecurrence, writeSeriesRecurrence} from '../seriesRecurrence'

const PACIFIC = 'America/Los_Angeles'
// a rule as the recurrence settings dialog writes it: every 2 weeks on Thursday at 2 PM Pacific
const dialogRule = buildWeeklyRule(2, [RRule.TH], dayjs.tz('2026-12-17 14:00', PACIFIC), PACIFIC)

describe('series recurrence', () => {
  it('writes back the rule it read, as the dialog would save it unchanged', () => {
    const recurrence = readSeriesRecurrence(dialogRule.toString())!
    const savedByDialog = buildWeeklyRule(
      dialogRule.options.interval,
      dialogRule.options.byweekday.map(
        (weekday) =>
          [RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR, RRule.SA, RRule.SU][weekday]!
      ),
      fromRRuleDateTime(dialogRule),
      PACIFIC
    )
    expect(writeSeriesRecurrence(recurrence)).toBe(savedByDialog.toString())
  })

  it('runs on Monday and Thursday every other week, keeping its first date and time', () => {
    const recurrence = readSeriesRecurrence(dialogRule.toString())!
    const rule = writeSeriesRecurrence({...recurrence, weekdays: [0, 3]})
    expect(rule).toContain('DTSTART;TZID=America/Los_Angeles:20261217T140000')
    expect(rule).toContain('INTERVAL=2')
    expect(rule).toContain('BYDAY=MO,TH')
  })

  it('moves the time on the rule’s own clock', () => {
    const recurrence = readSeriesRecurrence(dialogRule.toString())!
    const rule = writeSeriesRecurrence({...recurrence, minutes: 9 * 60 + 30, interval: 3})
    expect(rule).toContain('DTSTART;TZID=America/Los_Angeles:20261217T093000')
    expect(rule).toContain('INTERVAL=3')
  })
})
