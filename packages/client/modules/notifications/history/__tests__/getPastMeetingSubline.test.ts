import getPastMeetingSubline from '../getPastMeetingSubline'

const now = new Date('2026-12-07T09:00:00').getTime()

test('names the type, the day it ended and the members', () => {
  expect(
    getPastMeetingSubline(
      {meetingType: 'retrospective', endedAt: '2026-11-19T15:30:00', memberCount: 7},
      '2026-11-19T15:31:00',
      now
    )
  ).toBe('Retrospective · Ended Nov 19 · 7 members')
})

test('a meeting from last year shows the year, and one member reads singular', () => {
  expect(
    getPastMeetingSubline(
      {meetingType: 'action', endedAt: '2025-11-19T15:30:00', memberCount: 1},
      '2025-11-19T15:31:00',
      now
    )
  ).toBe('Team Check-in · Ended Nov 19, 2025 · 1 member')
})

test('a meeting with no end falls back to the event’s date', () => {
  expect(
    getPastMeetingSubline(
      {meetingType: 'poker', endedAt: null, memberCount: 3},
      '2026-10-02T10:00:00',
      now
    )
  ).toBe('Sprint Poker · Ended Oct 2 · 3 members')
})

test('a meeting that ended today still reads as a date', () => {
  expect(
    getPastMeetingSubline(
      {meetingType: 'teamPrompt', endedAt: '2026-12-07T08:00:00', memberCount: 2},
      '2026-12-07T08:01:00',
      now
    )
  ).toBe('Standup · Ended Dec 7 · 2 members')
})
