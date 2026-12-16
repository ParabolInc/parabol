import dayjs from 'dayjs'
import {getCalendarEvents} from '../meetingCalendarEvents'
import {buildMeetingRRule} from '../pendingMeeting'

const teamWith = (recurrenceRule: string, duration = 60, ownerUserId: string | null = null) => ({
  id: 'team1',
  name: 'Product',
  activeMeetingSeries: [
    {
      id: 'series1',
      title: 'Product retro',
      meetingType: 'retrospective' as const,
      recurrenceRule,
      duration,
      ownerUserId,
      groupId: null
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
    const events = getCalendarEvents([teamWith(rule)], from, from.add(28, 'day'), from, 'user1')
    expect(events.map(({start}) => start.toISOString())).toEqual([
      '2026-12-17T22:00:00.000Z',
      '2026-12-31T22:00:00.000Z'
    ])
  })

  it('reads back a rule Schedule builds at the slot that was picked', () => {
    const slot = dayjs('2026-12-18T14:00:00')
    const rule = buildMeetingRRule('weekly', slot).toString()
    const now = slot.subtract(1, 'day')
    const [first, second] = getCalendarEvents(
      [teamWith(rule)],
      now,
      now.add(10, 'day'),
      now,
      'user1'
    )
    expect(first?.start.valueOf()).toBe(slot.valueOf())
    expect(second?.start.valueOf()).toBe(slot.add(7, 'day').valueOf())
  })

  it('shows a series only from now on, as long as it was proposed when it has no duration', () => {
    const rule = 'DTSTART:20261214T170000Z\nRRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'
    const now = dayjs('2026-12-16T12:00:00Z')
    const window = [now.subtract(2, 'day'), now.add(1, 'day'), now, 'user1'] as const
    const [unknownLength] = getCalendarEvents([teamWith(rule, 0)], ...window)
    const [short] = getCalendarEvents([teamWith(rule, 10)], ...window)
    expect(unknownLength?.start.toISOString()).toBe('2026-12-16T17:00:00.000Z')
    expect([unknownLength, short].map((event) => event?.end.diff(event.start, 'minute'))).toEqual([
      60, 30
    ])
  })

  it('lets the owner of a series reschedule it, or anyone when it has none', () => {
    const rule = 'DTSTART:20261218T170000Z\nRRULE:FREQ=WEEKLY;BYDAY=FR'
    const now = dayjs('2026-12-16T12:00:00Z')
    const window = [now, now.add(7, 'day'), now, 'user1'] as const
    const [owned] = getCalendarEvents([teamWith(rule, 60, 'user1')], ...window)
    const [someoneElses] = getCalendarEvents([teamWith(rule, 60, 'user2')], ...window)
    const [unowned] = getCalendarEvents([teamWith(rule)], ...window)
    expect([
      owned?.series?.canEdit,
      someoneElses?.series?.canEdit,
      unowned?.series?.canEdit
    ]).toEqual([true, false, true])
  })

  it('runs a meeting in progress until now, or until it is due to end', () => {
    const now = dayjs('2026-12-16T12:00:00Z')
    const meetingTeam = {
      ...teamWith('DTSTART:20261214T170000Z\nRRULE:FREQ=WEEKLY;BYDAY=MO'),
      activeMeetingSeries: [],
      activeMeetings: [
        {
          id: 'm1',
          name: 'Retro #2',
          meetingType: 'retrospective' as const,
          createdAt: '2026-12-14T16:00:00Z',
          scheduledEndTime: null
        },
        {
          id: 'm2',
          name: 'Standup',
          meetingType: 'teamPrompt' as const,
          createdAt: '2026-12-15T16:00:00Z',
          scheduledEndTime: '2026-12-17T16:00:00Z'
        }
      ]
    }
    const events = getCalendarEvents(
      [meetingTeam],
      now.subtract(3, 'day'),
      now.add(3, 'day'),
      now,
      'user1'
    )
    expect(events.map(({meetingId, end}) => [meetingId, end.toISOString()])).toEqual([
      ['m1', '2026-12-16T12:00:00.000Z'],
      ['m2', '2026-12-17T16:00:00.000Z']
    ])
  })
})
