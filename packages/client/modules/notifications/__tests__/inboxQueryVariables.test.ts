import {getInboxReadAfter, INBOX_FIRST} from '../inboxQueryVariables'

const thirtyDaysBeforeDec3 = new Date(2026, 10, 3).toISOString()

test('the Inbox asks for up to 500 notifications', () => {
  expect(INBOX_FIRST).toBe(500)
})

test('the window starts at local midnight 30 days ago', () => {
  expect(getInboxReadAfter(new Date(2026, 11, 3, 15, 30))).toBe(thirtyDaysBeforeDec3)
})

test('the window does not move during the day, so the query key is stable', () => {
  expect(getInboxReadAfter(new Date(2026, 11, 3, 0, 1))).toBe(thirtyDaysBeforeDec3)
  expect(getInboxReadAfter(new Date(2026, 11, 3, 23, 59))).toBe(thirtyDaysBeforeDec3)
})
