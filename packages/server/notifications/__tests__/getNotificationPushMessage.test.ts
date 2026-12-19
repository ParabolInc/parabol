import getNotificationPushMessage from '../getNotificationPushMessage'

const notification = {type: 'TEAM_ARCHIVED' as const, userId: 'user1'}

test('a notification with no meeting or page opens the Inbox', () => {
  expect(getNotificationPushMessage(notification, 'MENTIONED', undefined).url).toBe('/inbox')
})
