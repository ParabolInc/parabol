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
