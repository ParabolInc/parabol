import getIdleDays, {IDLE_DAYS} from '../getIdleDays'

const DAY_MS = 86_400_000
const now = Date.parse('2026-11-30T12:00:00.000Z')
const timeAgo = (ms: number) => new Date(now - ms).toISOString()
const timeAhead = (ms: number) => new Date(now + ms).toISOString()

test('a meeting is idle from 30 whole days without an update', () => {
  expect(IDLE_DAYS).toBe(30)
  expect(getIdleDays({updatedAt: timeAgo(30 * DAY_MS), scheduledEndTime: null}, now)).toBe(30)
  expect(getIdleDays({updatedAt: timeAgo(30 * DAY_MS - 1), scheduledEndTime: null}, now)).toBeNull()
  expect(getIdleDays({updatedAt: timeAgo(29 * DAY_MS), scheduledEndTime: null}, now)).toBeNull()
  expect(
    getIdleDays({updatedAt: timeAgo(120 * DAY_MS + 3_600_000), scheduledEndTime: undefined}, now)
  ).toBe(120)
})

test('a scheduled end still ahead keeps a meeting from being idle, and one already past does not', () => {
  const updatedAt = timeAgo(40 * DAY_MS)
  expect(getIdleDays({updatedAt, scheduledEndTime: timeAhead(3_600_000)}, now)).toBeNull()
  expect(getIdleDays({updatedAt, scheduledEndTime: timeAgo(3_600_000)}, now)).toBe(40)
})

test('a missing, unreadable or future updatedAt means not idle', () => {
  expect(getIdleDays({updatedAt: undefined, scheduledEndTime: undefined}, now)).toBeNull()
  expect(getIdleDays({updatedAt: null, scheduledEndTime: null}, now)).toBeNull()
  expect(getIdleDays({updatedAt: 'not a date', scheduledEndTime: null}, now)).toBeNull()
  expect(getIdleDays({updatedAt: timeAhead(DAY_MS), scheduledEndTime: null}, now)).toBeNull()
})
