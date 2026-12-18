import type {Notification} from '../postgres/types/pg'
import type {NotificationEvent} from './notificationEventWays'

type NotificationKind = Pick<Notification, 'type' | 'involvement'>

/** The event a user chooses ways for, when an in-app notification belongs to one. Null for the rest, which always arrive */
const getNotificationEvent = ({type, involvement}: NotificationKind): NotificationEvent | null => {
  switch (type) {
    case 'DISCUSSION_MENTIONED':
    case 'MENTIONED':
    case 'PAGE_MENTIONED':
    case 'RESPONSE_MENTIONED':
    case 'RESPONSE_REPLIED':
      return 'MENTIONED'
    case 'TASK_INVOLVES':
      return involvement === 'ASSIGNEE' ? 'TASK_ASSIGNED' : 'MENTIONED'
    case 'MEETING_ENDING_SOON':
    case 'MEETING_STAGE_TIME_LIMIT_END':
    case 'TEAM_HEALTH_RESPONSE_DUE':
      return type
    case 'PAGE_ACCESS_GRANTED':
      return 'PAGE_SHARED'
    default:
      return null
  }
}

export default getNotificationEvent
