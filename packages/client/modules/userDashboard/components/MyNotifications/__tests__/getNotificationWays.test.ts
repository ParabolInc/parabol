import type {ChatConnection, NotificationEventSetting} from '../notificationSettingsTypes'
import {getNotificationWays} from '../notificationWays'

const slackConnection = {service: 'slack'} as ChatConnection
const eventSettings = (deliverableWays: NotificationEventSetting['deliverableWays']) =>
  [{event: 'meetingStart', ways: [], deliverableWays}] as NotificationEventSetting[]

test('a column for each way some event can be sent, chat tools only when connected', () => {
  expect(
    getNotificationWays([slackConnection], eventSettings(['app', 'email', 'push', 'slack']))
  ).toEqual(['app', 'email', 'push', 'slack'])
  expect(getNotificationWays([], eventSettings(['app', 'email', 'push', 'slack']))).toEqual([
    'app',
    'email',
    'push'
  ])
})

test('no Push column when the server cannot send push', () => {
  expect(getNotificationWays([slackConnection], eventSettings(['app', 'email', 'slack']))).toEqual([
    'app',
    'email',
    'slack'
  ])
})
