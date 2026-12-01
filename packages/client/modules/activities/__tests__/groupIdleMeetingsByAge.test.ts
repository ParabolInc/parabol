import groupIdleMeetingsByAge from '../groupIdleMeetingsByAge'

const idleMeeting = (name: string, idleDays: number, updatedAt = '2026-01-01T00:00:00.000Z') => ({
  name,
  idleDays,
  updatedAt
})
const shapeOf = (groups: ReturnType<typeof groupIdleMeetingsByAge>) =>
  groups.map(({key, label, meetings}) => [key, label, meetings.map(({name}) => name)])

test('groups 90 days or more, 30 to 89 days and under 30 days, oldest group first', () => {
  const meetings = [
    idleMeeting('recent', 5),
    idleMeeting('month', 30),
    idleMeeting('quarter', 90),
    idleMeeting('almostQuarter', 89),
    idleMeeting('almostMonth', 29),
    idleMeeting('ancient', 200)
  ]
  expect(shapeOf(groupIdleMeetingsByAge(meetings))).toEqual([
    ['threeMonthsOrMore', '3 months or more', ['ancient', 'quarter']],
    ['oneToThreeMonths', '1 to 3 months', ['almostQuarter', 'month']],
    ['underAMonth', 'Under a month', ['almostMonth', 'recent']]
  ])
})

test('lists a group oldest first, by last update when the days tie', () => {
  const meetings = [
    idleMeeting('later', 40, '2026-10-01T10:00:00.000Z'),
    idleMeeting('earlier', 40, '2026-10-01T09:00:00.000Z')
  ]
  expect(shapeOf(groupIdleMeetingsByAge(meetings))).toEqual([
    ['oneToThreeMonths', '1 to 3 months', ['earlier', 'later']]
  ])
})

test('leaves out a group with no meetings', () => {
  expect(groupIdleMeetingsByAge([idleMeeting('recent', 6)]).map(({key}) => key)).toEqual([
    'underAMonth'
  ])
  expect(groupIdleMeetingsByAge([])).toEqual([])
})

test('sums up a folded group by its first two names', () => {
  const names = [
    'Standup',
    'Platform Retro #12',
    'Q3 estimation',
    'Release standup',
    'Demo Check-in',
    'Sprint Poker #9'
  ]
  const summaryOf = (count: number) =>
    groupIdleMeetingsByAge(
      names.slice(0, count).map((name, nameIndex) => idleMeeting(name, 200 - nameIndex))
    )[0]!.summary
  expect(summaryOf(1)).toBe('Standup')
  expect(summaryOf(2)).toBe('Standup and Platform Retro #12')
  expect(summaryOf(3)).toBe('Standup, Platform Retro #12 and 1 more')
  expect(summaryOf(6)).toBe('Standup, Platform Retro #12 and 4 more')
})

test('keeps the count of more names when the second name is empty', () => {
  const meetings = [
    idleMeeting('Standup', 200),
    idleMeeting('', 199),
    idleMeeting('Q3 estimation', 198)
  ]
  expect(groupIdleMeetingsByAge(meetings)[0]!.summary).toBe('Standup,  and 1 more')
})
