import getHistoryDateGroup from '../getHistoryDateGroup'

const setLocalClock = (localTime: string) => {
  jest.useFakeTimers({now: new Date(localTime)})
}

afterEach(() => {
  jest.useRealTimers()
})

describe('with the clock at Nov 26 2026, 3 pm', () => {
  beforeEach(() => {
    setLocalClock('2026-11-26T15:00:00')
  })

  test.each([
    ['2026-11-26T08:00:00', 'Today'],
    ['2026-11-26T00:00:00', 'Today'],
    ['2026-11-25T23:59:00', 'Last 7 days'],
    ['2026-11-19T00:00:00', 'Last 7 days'],
    ['2026-11-18T23:59:00', 'Earlier in November'],
    ['2026-11-01T00:00:00', 'Earlier in November'],
    ['2026-10-31T23:59:00', 'Before November'],
    ['2025-03-02T10:00:00', 'Before November']
  ])('puts %s under %s', (createdAt, expectedGroup) => {
    expect(getHistoryDateGroup(createdAt, Date.now())).toBe(expectedGroup)
  })

  test('files an item stamped after now under Today', () => {
    expect(getHistoryDateGroup('2026-11-26T15:05:00', Date.now())).toBe('Today')
  })
})

describe('with the clock at Dec 3 2026, 10 am', () => {
  beforeEach(() => {
    setLocalClock('2026-12-03T10:00:00')
  })

  test('keeps last month’s days inside Last 7 days', () => {
    expect(getHistoryDateGroup('2026-11-27T09:00:00', Date.now())).toBe('Last 7 days')
  })

  test('names the current month, not the one the item is from', () => {
    expect(getHistoryDateGroup('2026-11-25T09:00:00', Date.now())).toBe('Before December')
  })
})

describe('with a now argument a week after the system clock', () => {
  beforeEach(() => {
    setLocalClock('2026-11-26T15:00:00')
  })

  test('groups by the now argument, not by the system clock', () => {
    const nowArgument = new Date('2026-12-03T10:00:00').getTime()
    expect(getHistoryDateGroup('2026-12-02T09:00:00', nowArgument)).toBe('Last 7 days')
    expect(getHistoryDateGroup('2026-11-25T09:00:00', nowArgument)).toBe('Before December')
  })
})

test('names the new month after a year rollover', () => {
  setLocalClock('2027-01-05T10:00:00')
  expect(getHistoryDateGroup('2026-12-20T10:00:00', Date.now())).toBe('Before January')
  expect(getHistoryDateGroup('2027-01-02T10:00:00', Date.now())).toBe('Last 7 days')
})

describe('across the daylight saving change of Nov 1 2026', () => {
  test('the test zone changes its clocks between Oct 26 and Nov 2 (jest.config.js pins America/Chicago)', () => {
    const offsetBeforeChange = new Date(2026, 9, 26).getTimezoneOffset()
    const offsetAfterChange = new Date(2026, 10, 2).getTimezoneOffset()
    expect(offsetAfterChange).not.toBe(offsetBeforeChange)
  })

  test('counts seven calendar days back from midnight', () => {
    setLocalClock('2026-11-02T10:00:00')
    expect(getHistoryDateGroup('2026-10-26T00:00:00', Date.now())).toBe('Last 7 days')
    expect(getHistoryDateGroup('2026-10-25T23:59:00', Date.now())).toBe('Before November')
  })
})
