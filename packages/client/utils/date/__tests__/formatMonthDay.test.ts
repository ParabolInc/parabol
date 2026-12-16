import getTurnToShareText from '../../getTurnToShareText'
import formatMonthDay from '../formatMonthDay'

test('writes the short month and day', () => {
  expect(formatMonthDay('2026-12-21T09:00:00')).toBe('Dec 21')
  expect(formatMonthDay(new Date('2027-01-05T23:30:00'))).toBe('Jan 5')
})

test('matches the turn text and the due-date toggle', () => {
  const lastRetroEndedAt = '2026-12-21T09:00:00'
  const openTaskSinceRetro = {status: 'active', dueDate: null, createdAt: '2026-12-22T09:00:00'}
  const now = new Date('2026-12-23T09:00:00').getTime()
  expect(getTurnToShareText([openTaskSinceRetro], lastRetroEndedAt, now)).toBe(
    'Your turn to share! 1 open: 1 new since Dec 21.'
  )
  expect(formatMonthDay(lastRetroEndedAt)).toBe('Dec 21')
  expect(formatMonthDay('2027-03-09T00:00:00')).toBe('Mar 9')
})
