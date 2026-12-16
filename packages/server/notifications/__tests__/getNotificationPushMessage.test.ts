import getNotificationPushMessage from '../getNotificationPushMessage'

const notification = {type: 'TEAM_ARCHIVED' as const, userId: 'user1'}

test('a notification with no meeting or page opens the Inbox', () => {
  expect(getNotificationPushMessage(notification, 'MENTIONED', undefined).url).toBe('/inbox')
})

test('a notification about a meeting opens the meeting', () => {
  expect(
    getNotificationPushMessage({...notification, meetingId: 'meeting1'}, 'MENTIONED', undefined).url
  ).toBe('/meet/meeting1')
})

test('an assigned task opens My Tasks', () => {
  expect(getNotificationPushMessage(notification, 'TASK_ASSIGNED', undefined).url).toBe('/me/tasks')
})
