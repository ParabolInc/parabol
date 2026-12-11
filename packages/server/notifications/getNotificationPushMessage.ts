import type {Notification} from '../postgres/types/pg'
import {CipherId} from '../utils/CipherId'
import type {NotificationEvent} from './notificationEventWays'
import type {PushMessage} from './sendPushNotifications'

export type PushedNotification = Pick<Notification, 'type' | 'userId'> &
  Partial<Pick<Notification, 'involvement' | 'teamId' | 'meetingId' | 'pageId'>>

const getTitle = (event: NotificationEvent, type: Notification['type']) => {
  switch (event) {
    case 'MENTIONED':
      return type === 'RESPONSE_REPLIED' ? 'Someone replied to you' : 'You were mentioned'
    case 'TASK_ASSIGNED':
      return 'A task was assigned to you'
    case 'MEETING_STAGE_TIME_LIMIT_END':
      return 'The timer ran out'
    case 'TEAM_HEALTH_RESPONSE_DUE':
      return 'A Team Health check is about to close'
    case 'PAGE_SHARED':
      return 'A page was shared with you'
    default:
      return 'Parabol'
  }
}

/**
 * What a browser shows for an in-app notification. It names the meeting and nothing else of the content,
 * since a push can appear on a locked screen
 */
const getNotificationPushMessage = (
  notification: PushedNotification,
  event: NotificationEvent,
  meetingName: string | undefined
): PushMessage => {
  const {type, meetingId, pageId} = notification
  const url = meetingId
    ? `/meet/${meetingId}`
    : pageId
      ? `/pages/${CipherId.encrypt(pageId)}`
      : event === 'TASK_ASSIGNED'
        ? '/me/tasks'
        : '/notifications'
  return {
    title: getTitle(event, type),
    ...(meetingName && {body: meetingName}),
    url,
    tag: `${event}:${meetingId ?? pageId ?? ''}`
  }
}

export default getNotificationPushMessage
