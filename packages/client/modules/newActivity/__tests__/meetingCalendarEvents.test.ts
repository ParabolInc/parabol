import dayjs from 'dayjs'
import {getCalendarEvents} from '../meetingCalendarEvents'
import {buildMeetingRRule} from '../pendingMeeting'

const teamWith = (recurrenceRule: string, duration = 60) => ({
  id: 'team1',
  name: 'Product',
  activeMeetingSeries: [
    {
      id: 'series1',
      title: 'Product retro',
      meetingType: 'retrospective' as const,
      recurrenceRule,
      duration
    }
  ],
  activeMeetings: []
})

describe('getCalendarEvents', () => {
  it('places a rule written in another zone at its real instants', () => {
    // 2 PM in Los Angeles is 10 PM UTC in December
    const rule =
      'DTSTART;TZID=America/Los_Angeles:20261217T140000\nRRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=TH'
    const from = dayjs('2026-12-14T00:00:00Z')
    const events = getCalendarEvents([teamWith(rule)], from, from.add(28, 'day'), from)
    expect(events.map(({start}) => start.toISOString())).toEqual([
      '2026-12-17T22:00:00.000Z',
      '2026-12-31T22:00:00.000Z'
    ])
  })

  it('reads back a rule Schedule builds at the slot that was picked', () => {
    const slot = dayjs('2026-12-18T14:00:00')
    const rule = buildMeetingRRule('weekly', slot).toString()
    const now = slot.subtract(1, 'day')
    const [first, second] = getCalendarEvents([teamWith(rule)], now, now.add(10, 'day'), now)
    expect(first?.start.valueOf()).toBe(slot.valueOf())
    expect(second?.start.valueOf()).toBe(slot.add(7, 'day').valueOf())
  })

  it('shows a series only from now on and gives a short one enough height to read', () => {
    const rule = 'DTSTART:20261214T170000Z\nRRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'
    const now = dayjs('2026-12-16T12:00:00Z')
    const events = getCalendarEvents(
      [teamWith(rule, 0)],
      now.subtract(2, 'day'),
      now.add(1, 'day'),
      now
    )
    expect(events.map(({start}) => start.toISOString())).toEqual(['2026-12-16T17:00:00.000Z'])
    expect(events[0]?.end.diff(events[0].start, 'minute')).toBe(30)
  })
})
