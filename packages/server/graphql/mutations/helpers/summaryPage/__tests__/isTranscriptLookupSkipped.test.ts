import isTranscriptLookupSkipped from '../isTranscriptLookupSkipped'

const DAY = 24 * 60 * 60 * 1000
const endedAt = new Date('2026-12-01T12:00:00.000Z')
const lastActivityBefore = (days: number, extraMs = 0) =>
  new Date(endedAt.getTime() - days * DAY - extraMs)
const manualEnd = (lastActivityAt: Date) => ({lastActivityAt, endedAt, isSeriesEnd: false})

test('looks for a transcript when the meeting moved within 7 days of its end', () => {
  expect(isTranscriptLookupSkipped(manualEnd(lastActivityBefore(0)))).toBe(false)
  expect(isTranscriptLookupSkipped(manualEnd(lastActivityBefore(7)))).toBe(false)
})

test('skips the lookup once a person ends a meeting more than 7 days after its last update', () => {
  expect(isTranscriptLookupSkipped(manualEnd(lastActivityBefore(7, 1)))).toBe(true)
  expect(isTranscriptLookupSkipped(manualEnd(lastActivityBefore(120)))).toBe(true)
})

test('always looks for a transcript when the series ends the meeting', () => {
  expect(
    isTranscriptLookupSkipped({lastActivityAt: lastActivityBefore(30), endedAt, isSeriesEnd: true})
  ).toBe(false)
})
