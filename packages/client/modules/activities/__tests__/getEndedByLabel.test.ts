import getEndedByLabel from '../getEndedByLabel'

const autoEndsAt = '2026-12-10T09:00:00.000Z'
const endedBySweep = '2026-12-10T09:05:00.000Z'

test('a meeting ended once its promised date had passed is attributed to Parabol', () => {
  expect(getEndedByLabel({autoEndsAt, endedAt: endedBySweep})).toBe('Ended by Parabol')
})

test('the full phrase gives the reason', () => {
  expect(getEndedByLabel({autoEndsAt, endedAt: endedBySweep}, 'full')).toBe(
    'Ended by Parabol because it had gone idle'
  )
})

test('a meeting ended in the same instant as its promised date is attributed to Parabol', () => {
  expect(getEndedByLabel({autoEndsAt, endedAt: autoEndsAt})).toBe('Ended by Parabol')
})

test.each(['short', 'full'] as const)(
  'the %s phrase names no duration and claims nothing about what people did',
  (variant) => {
    const label = getEndedByLabel({autoEndsAt, endedAt: endedBySweep}, variant)
    expect(label).not.toMatch(
      /\d|day|week|month|year|nobody|no one|archiv|clear|agenda|undo|reopen/i
    )
  }
)

test('a marked meeting that a person ended before its date is not attributed to Parabol', () => {
  expect(getEndedByLabel({autoEndsAt, endedAt: '2026-12-09T09:00:00.000Z'})).toBeNull()
  expect(getEndedByLabel({autoEndsAt, endedAt: '2026-12-09T09:00:00.000Z'}, 'full')).toBeNull()
})

test('a meeting that never had an end date is not attributed to Parabol', () => {
  expect(getEndedByLabel({autoEndsAt: null, endedAt: endedBySweep})).toBeNull()
  expect(getEndedByLabel({autoEndsAt: undefined, endedAt: endedBySweep})).toBeNull()
})

test('a meeting that ended before the idle clock existed is not attributed to Parabol', () => {
  expect(getEndedByLabel({autoEndsAt: null, endedAt: '2026-06-01T09:00:00.000Z'})).toBeNull()
})

test('a meeting that is still running is not attributed to Parabol', () => {
  expect(getEndedByLabel({autoEndsAt, endedAt: null})).toBeNull()
  expect(getEndedByLabel({autoEndsAt, endedAt: undefined})).toBeNull()
})
