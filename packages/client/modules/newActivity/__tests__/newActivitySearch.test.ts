import dayjs from 'dayjs'
import {getDefaultMeetingSlot, resolveMeetingStart} from '../meetingCalendarDays'
import {parseNewActivitySearch, toNewActivitySearch} from '../newActivitySearch'

describe('New Activity schedule links', () => {
  it('reads back the meeting a link was placing, at the same instant', () => {
    const meeting = {
      type: 'retrospective' as const,
      templateId: 'fourLs',
      teamIds: ['team1', 'team2'],
      start: dayjs('2026-12-17T14:00:00-08:00'),
      recurrence: {interval: 2, weekdays: [0, 3]}
    }
    const parsed = parseNewActivitySearch(`?${toNewActivitySearch(meeting)}`)
    expect({...parsed, start: parsed.start?.valueOf()}).toEqual({
      ...meeting,
      isScheduling: true,
      start: meeting.start.valueOf()
    })
  })

  it('reads a meeting that does not repeat', () => {
    expect(parseNewActivitySearch('?view=schedule&type=poker&every=0').recurrence).toEqual({
      interval: 0,
      weekdays: []
    })
  })

  it('ignores what it does not recognize', () => {
    expect(parseNewActivitySearch('?type=standup&start=soon&every=2&days=XX')).toEqual({
      isScheduling: false,
      type: null,
      templateId: null,
      teamIds: [],
      start: null,
      recurrence: null
    })
  })

  it('moves a start that has passed or lands on a weekend where the viewer is', () => {
    const now = dayjs('2026-12-16T20:00:00Z')
    const nextSlot = getDefaultMeetingSlot(now).valueOf()
    expect(resolveMeetingStart(dayjs('2026-12-19T10:00:00'), now).valueOf()).toBe(nextSlot)
    expect(resolveMeetingStart(dayjs('2026-12-01T17:00:00Z'), now).valueOf()).toBe(nextSlot)
  })
})
