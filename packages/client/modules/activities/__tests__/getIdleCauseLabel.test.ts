import dayjs from 'dayjs'
import getIdleCauseLabel from '../getIdleCauseLabel'

const NOW = new Date(2026, 11, 17, 12)
const daysAgo = (days: number) => dayjs(NOW).subtract(days, 'day').toDate()

test('says how long the meeting has been idle', () => {
  expect(getIdleCauseLabel(daysAgo(73), NOW)).toBe('Idle 73 days')
})

test('stays true for a meeting that was already idle for a year when it was marked', () => {
  expect(getIdleCauseLabel(daysAgo(430), NOW)).toBe('Idle 430 days')
})

test('names no threshold: the count follows the last activity, not the rule', () => {
  expect(getIdleCauseLabel(daysAgo(61), NOW)).toBe('Idle 61 days')
  expect(getIdleCauseLabel(daysAgo(200), NOW)).toBe('Idle 200 days')
})

test('counts whole days, so 73 days and a few hours is still 73', () => {
  const seventyThreeDaysAndHours = dayjs(NOW).subtract(73, 'day').subtract(5, 'hour').toDate()
  expect(getIdleCauseLabel(seventyThreeDaysAndHours, NOW)).toBe('Idle 73 days')
})

test('uses the singular for one day', () => {
  expect(getIdleCauseLabel(daysAgo(1), NOW)).toBe('Idle 1 day')
})
