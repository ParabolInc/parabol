import groupSupportMessagesByDay from '../groupSupportMessagesByDay'

const now = new Date(2026, 10, 30, 15, 0)

test('messages group by local day, each labelled with its day and its first time', () => {
  const messages = [
    {id: 'a', createdAt: new Date(2026, 9, 1, 8, 2).toISOString()},
    {id: 'b', createdAt: new Date(2026, 10, 29, 16, 12).toISOString()},
    {id: 'c', createdAt: new Date(2026, 10, 30, 9, 5).toISOString()},
    {id: 'd', createdAt: new Date(2026, 10, 30, 14, 38).toISOString()}
  ]
  expect(
    groupSupportMessagesByDay(messages, now).map(({label, messages: day}) => [
      label,
      day.map(({id}) => id)
    ])
  ).toEqual([
    ['Oct 1 8:02 AM', ['a']],
    ['Yesterday 4:12 PM', ['b']],
    ['Today 9:05 AM', ['c', 'd']]
  ])
})

test('a day keeps its key when its label changes at midnight, and a year apart is another day', () => {
  const sentToday = new Date(2026, 10, 30, 9, 5)
  const sentLastYear = new Date(2025, 10, 30, 9, 5)
  const messages = [
    {id: 'a', createdAt: sentLastYear.toISOString()},
    {id: 'b', createdAt: sentToday.toISOString()}
  ]
  const groupsToday = groupSupportMessagesByDay(messages, now)
  const groupsTomorrow = groupSupportMessagesByDay(messages, new Date(2026, 11, 1, 0, 1))
  expect(groupsToday.map(({label}) => label)).toEqual(['Nov 30, 2025 9:05 AM', 'Today 9:05 AM'])
  expect(groupsTomorrow.map(({label}) => label)).toEqual([
    'Nov 30, 2025 9:05 AM',
    'Yesterday 9:05 AM'
  ])
  expect(groupsToday.map(({dayKey}) => dayKey)).toEqual([
    sentLastYear.toDateString(),
    sentToday.toDateString()
  ])
  expect(groupsTomorrow.map(({dayKey}) => dayKey)).toEqual(groupsToday.map(({dayKey}) => dayKey))
})
