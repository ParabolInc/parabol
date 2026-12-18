import dayjs from 'dayjs'
import getEndingSoonLabel from '../getEndingSoonLabel'

const NOW = new Date(2026, 11, 17, 12)
const daysFromNow = (days: number) => dayjs(NOW).add(days, 'day').toDate()

test('an unmarked meeting has no label', () => {
  expect(getEndingSoonLabel(null, NOW)).toBeNull()
})

test.each([
  {daysAhead: 30, label: 'Ends Jan 16'},
  {daysAhead: 8, label: 'Ends Dec 25'},
  {daysAhead: 7, label: 'Ends in 7 days'},
  {daysAhead: 2, label: 'Ends in 2 days'},
  {daysAhead: 1, label: 'Ends tomorrow'},
  {daysAhead: 0, label: 'Ends today'}
])('a meeting ending $daysAhead days from now reads $label', ({daysAhead, label}) => {
  expect(getEndingSoonLabel(daysFromNow(daysAhead), NOW)).toBe(label)
})

test('counts calendar days, so late evening to early morning is tomorrow', () => {
  const lateEvening = new Date(2026, 11, 17, 23, 30)
  const earlyMorning = new Date(2026, 11, 18, 0, 30)
  expect(getEndingSoonLabel(earlyMorning, lateEvening)).toBe('Ends tomorrow')
})

test('counts calendar days, so a deadline later today is today', () => {
  const earlyMorning = new Date(2026, 11, 17, 0, 30)
  const lateEvening = new Date(2026, 11, 17, 23, 30)
  expect(getEndingSoonLabel(lateEvening, earlyMorning)).toBe('Ends today')
})

test('a deadline the sweep has not reached yet makes no claim about a date, past or today', () => {
  expect(getEndingSoonLabel(daysFromNow(-3), NOW)).toBe('Ends soon')
  expect(getEndingSoonLabel(daysFromNow(-1), NOW)).toBe('Ends soon')
})
