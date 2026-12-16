import type {ParsedLocation} from '@tanstack/react-router'
import isNotificationsPageLocation from '../isNotificationsPageLocation'

const makeLocation = (pathname: string, maskedLocation?: ParsedLocation) =>
  ({pathname, maskedLocation}) as ParsedLocation

test.each(['/inbox', '/inbox/', '/Inbox'])('%s is the Notifications page', (pathname) => {
  expect(isNotificationsPageLocation(makeLocation(pathname))).toBe(true)
})

test.each(['/meetings', '/inbox/old', '/', '/me/notifications'])(
  '%s is not the Notifications page',
  (pathname) => {
    expect(isNotificationsPageLocation(makeLocation(pathname))).toBe(false)
  }
)

test('History is its own page when asked about by its path', () => {
  const historyPath = '/inbox/history'
  expect(isNotificationsPageLocation(makeLocation('/inbox/history'), historyPath)).toBe(true)
  expect(isNotificationsPageLocation(makeLocation('/inbox'), historyPath)).toBe(false)
  expect(isNotificationsPageLocation(makeLocation('/inbox/history'))).toBe(false)
})

test('no location is not the Notifications page', () => {
  expect(isNotificationsPageLocation(undefined)).toBe(false)
})

test('a location carrying the masked join-request review is not the Notifications page', () => {
  const reviewMask = makeLocation('/organization-join-request/request1')
  expect(isNotificationsPageLocation(makeLocation('/inbox', reviewMask))).toBe(false)
})
