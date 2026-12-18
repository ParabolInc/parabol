import type {NotificationEvent} from './notificationSettingsTypes'

interface EventCopy {
  label: string
  when: string
  summary: string
}

export const notificationEventCopy: Record<NotificationEvent, EventCopy> = {
  meetingStart: {
    label: 'A meeting starts',
    when: 'when a meeting starts',
    summary: 'meeting starts'
  },
  meetingEnd: {label: 'A meeting ends', when: 'when a meeting ends', summary: 'meeting ends'},
  MEETING_STAGE_TIME_LIMIT_START: {
    label: 'A timer starts',
    when: 'when a timer starts',
    summary: 'timer starts'
  },
  STANDUP_RESPONSE_SUBMITTED: {
    label: 'Someone posts a standup response',
    when: 'when someone posts a standup response',
    summary: 'standup responses'
  },
  MENTIONED: {
    label: 'Someone mentions or replies to me',
    when: 'when someone mentions or replies to me',
    summary: 'mentions and replies'
  },
  TASK_ASSIGNED: {
    label: 'A task is assigned to me',
    when: 'when a task is assigned to me',
    summary: 'assigned tasks'
  },
  MEETING_STAGE_TIME_LIMIT_END: {
    label: 'A timer runs out',
    when: 'when a timer runs out',
    summary: 'timer runs out'
  },
  TEAM_HEALTH_RESPONSE_DUE: {
    label: 'A Team Health check is about to close',
    when: 'when a Team Health check is about to close',
    summary: 'Team Health reminders'
  },
  PAGE_SHARED: {
    label: 'A page is shared with me',
    when: 'when a page is shared with me',
    summary: 'shared pages'
  },
  MEETING_ENDING_SOON: {
    label: 'A meeting I took part in is about to end on its own',
    when: 'when a meeting I took part in is about to end on its own',
    summary: 'meetings ending'
  }
}

export const TEAM_NOTIFICATION_EVENTS: readonly NotificationEvent[] = [
  'meetingStart',
  'meetingEnd',
  'MEETING_STAGE_TIME_LIMIT_START',
  'STANDUP_RESPONSE_SUBMITTED'
]
