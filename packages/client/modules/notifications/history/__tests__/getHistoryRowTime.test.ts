import relativeDate from '../../../../utils/date/relativeDate'
import getHistoryRowTime from '../getHistoryRowTime'

beforeEach(() => {
  jest.useFakeTimers({now: new Date('2026-11-26T15:00:00')})
})

afterEach(() => {
  jest.useRealTimers()
})

describe('for an item from today', () => {
  test('reads as relativeDate does', () => {
    const createdAt = '2026-11-26T14:00:00'
    expect(getHistoryRowTime(createdAt, Date.now())).toBe('1 hour ago')
    expect(getHistoryRowTime(createdAt, Date.now())).toBe(
      relativeDate(createdAt, {now: new Date(Date.now())})
    )
  })

  test('reads Just now inside the first minute', () => {
    expect(getHistoryRowTime('2026-11-26T14:59:30', Date.now())).toBe('Just now')
  })

  test('reads relative from local midnight on', () => {
    expect(getHistoryRowTime('2026-11-26T00:00:00', Date.now())).toBe('15 hours ago')
  })

  test('is the month and day when always absolute', () => {
    expect(getHistoryRowTime('2026-11-26T14:00:00', Date.now(), {isAlwaysAbsolute: true})).toBe(
      'Nov 26'
    )
  })
})

describe('for an item from before today', () => {
  test('is the month and day, from last night on back', () => {
    expect(getHistoryRowTime('2026-11-25T23:59:00', Date.now())).toBe('Nov 25')
    expect(getHistoryRowTime('2026-11-22T10:00:00', Date.now())).toBe('Nov 22')
  })

  test('leaves the year off earlier in this year', () => {
    expect(getHistoryRowTime('2026-01-01T00:00:00', Date.now())).toBe('Jan 1')
  })

  test('adds the year before this year', () => {
    expect(getHistoryRowTime('2025-09-02T10:00:00', Date.now())).toBe('Sep 2, 2025')
    expect(getHistoryRowTime('2025-12-31T23:59:00', Date.now())).toBe('Dec 31, 2025')
  })

  test('is unchanged when always absolute', () => {
    expect(getHistoryRowTime('2026-11-22T10:00:00', Date.now(), {isAlwaysAbsolute: true})).toBe(
      'Nov 22'
    )
    expect(getHistoryRowTime('2025-09-02T10:00:00', Date.now(), {isAlwaysAbsolute: true})).toBe(
      'Sep 2, 2025'
    )
  })
})

test('reads the now argument, not the system clock', () => {
  const nowArgument = new Date('2026-12-03T10:00:00').getTime()
  expect(getHistoryRowTime('2026-12-03T09:00:00', nowArgument)).toBe('1 hour ago')
  expect(getHistoryRowTime('2026-11-26T14:00:00', nowArgument)).toBe('Nov 26')
  const nextYearArgument = new Date('2027-01-05T10:00:00').getTime()
  expect(getHistoryRowTime('2026-12-31T23:00:00', nextYearArgument, {isAlwaysAbsolute: true})).toBe(
    'Dec 31, 2026'
  )
})

test('adds last year when the clock has just passed New Year', () => {
  jest.setSystemTime(new Date('2027-01-05T10:00:00'))
  expect(getHistoryRowTime('2026-12-31T23:00:00', Date.now())).toBe('Dec 31, 2026')
})
