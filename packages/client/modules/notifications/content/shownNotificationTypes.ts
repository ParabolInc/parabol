import type {NotificationEnum} from '~/__generated__/NotificationContentPicker_notification.graphql'

const SHOWN_NOTIFICATION_TYPES: ReadonlySet<NotificationEnum> = new Set<NotificationEnum>([
  'DISCUSSION_MENTIONED',
  'MEETING_STAGE_TIME_LIMIT_END',
  'RESPONSE_MENTIONED',
  'RESPONSE_REPLIED',
  'TASK_INVOLVES',
  'TEAM_HEALTH_RESPONSE_DUE'
])

export default SHOWN_NOTIFICATION_TYPES
