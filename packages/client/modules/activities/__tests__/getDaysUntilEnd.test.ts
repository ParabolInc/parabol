import dayjs from 'dayjs'
import getDaysUntilEnd from '../getDaysUntilEnd'

const NOW = new Date(2026, 11, 17, 12)
const daysFromNow = (days: number) => dayjs(NOW).add(days, 'day').toDate()

test('counts whole calendar days from today to the deadline', () => {
  expect(getDaysUntilEnd(daysFromNow(30), NOW)).toBe(30)
  expect(getDaysUntilEnd(daysFromNow(1), NOW)).toBe(1)
  expect(getDaysUntilEnd(NOW, NOW)).toBe(0)
})

test('is negative for a deadline already passed', () => {
  expect(getDaysUntilEnd(daysFromNow(-2), NOW)).toBe(-2)
})

test('keeps counting in whole days across a clock change', () => {
  const beforeSpringForward = new Date(2026, 2, 7, 12)
  const afterSpringForward = new Date(2026, 2, 9, 12)
  expect(getDaysUntilEnd(afterSpringForward, beforeSpringForward)).toBe(2)
})
