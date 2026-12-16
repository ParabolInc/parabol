import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'
import moveSeriesRule, {canMoveSeriesDay} from '../moveSeriesRule'

dayjs.extend(utc)
dayjs.extend(timezone)

const weekly = (start: string, byday: string, interval = 1) =>
  `DTSTART;TZID=America/Los_Angeles:${start}\nRRULE:FREQ=WEEKLY;INTERVAL=${interval};BYDAY=${byday}`

describe('moveSeriesRule', () => {
  it('moves a weekly series to the day and time it was dropped on', () => {
    const rule = moveSeriesRule(
      weekly('20261217T140000', 'TH'),
      dayjs('2026-12-17T14:00:00-08:00'),
      dayjs('2026-12-18T15:00:00-08:00')
    )
    expect(rule).toContain('DTSTART;TZID=America/Los_Angeles:20261218T150000')
    expect(rule).toContain('BYDAY=FR')
  })

  it('runs a series every 2 weeks in the week it was dropped on', () => {
    const rule = moveSeriesRule(
      weekly('20261203T140000', 'TH', 2),
      dayjs('2026-12-17T14:00:00-08:00'),
      dayjs('2026-12-24T14:00:00-08:00')
    )
    expect(rule).toContain('DTSTART;TZID=America/Los_Angeles:20261210T140000')
    expect(rule).toContain('INTERVAL=2')
    expect(rule).toContain('BYDAY=TH')
  })

  it('keeps the team’s clock when someone in another zone drags it past their midnight', () => {
    // Monday 9 PM in Los Angeles is Tuesday midnight in New York
    const rule = moveSeriesRule(
      weekly('20261214T210000', 'MO'),
      dayjs('2026-12-15T00:00:00-05:00'),
      dayjs('2026-12-15T01:00:00-05:00')
    )
    expect(rule).toContain('DTSTART;TZID=America/Los_Angeles:20261214T220000')
    expect(rule).toContain('BYDAY=MO')
  })

  it('changes only the time of a series that meets on several days', () => {
    const rule = moveSeriesRule(
      weekly('20261214T100000', 'MO,TU,WE,TH,FR'),
      dayjs('2026-12-17T10:00:00-08:00'),
      dayjs('2026-12-18T11:30:00-08:00')
    )
    expect(rule).toContain('DTSTART;TZID=America/Los_Angeles:20261214T113000')
    expect(rule).toContain('BYDAY=MO,TU,WE,TH,FR')
    expect(canMoveSeriesDay(weekly('20261214T100000', 'MO,TU,WE,TH,FR'))).toBe(false)
    expect(canMoveSeriesDay(weekly('20261214T100000', 'MO'))).toBe(true)
  })

  it('changes nothing when dropped where it was', () => {
    const start = dayjs('2026-12-17T14:00:00-08:00')
    expect(moveSeriesRule(weekly('20261217T140000', 'TH'), start, start)).toBeNull()
  })
})
