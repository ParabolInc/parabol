import dayjs from 'dayjs'
import {buildMeetingRRule, keepStartDay, moveToChosenDay} from '../pendingMeeting'

const wednesday = dayjs('2026-12-16T14:00:00')

describe('a meeting being placed', () => {
  it('meets on the day its block sits', () => {
    expect(keepStartDay({interval: 2, weekdays: [0]}, wednesday)).toEqual({
      interval: 2,
      weekdays: [2]
    })
    expect(keepStartDay({interval: 1, weekdays: [0, 3]}, wednesday)).toEqual({
      interval: 1,
      weekdays: [0, 2, 3]
    })
    expect(keepStartDay({interval: 0, weekdays: []}, wednesday)).toEqual({
      interval: 0,
      weekdays: []
    })
  })

  it('moves to the next day it meets when its own day is taken off', () => {
    expect(moveToChosenDay(wednesday, [0, 3]).format('YYYY-MM-DD HH:mm')).toBe('2026-12-17 14:00')
  })

  it('repeats on the days and weeks picked, and sends no rule when it does not repeat', () => {
    expect(buildMeetingRRule({interval: 0, weekdays: []}, wednesday)).toBeUndefined()
    expect(buildMeetingRRule({interval: 2, weekdays: [0, 3]}, wednesday)?.toString()).toContain(
      'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH'
    )
  })
})
