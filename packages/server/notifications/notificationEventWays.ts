import type {Notificationeventenum, Notificationwayenum} from '../postgres/types/pg'

export type NotificationEvent = Notificationeventenum
export type NotificationWay = Notificationwayenum
export type ChatService = Extract<NotificationWay, 'slack' | 'mattermost' | 'msTeams'>

interface EventWays {
  /** What a user gets until they choose otherwise: what each event sent before users could choose, plus push */
  defaultWays: readonly NotificationWay[]
  /** Every way something can send this event. A way missing here must never be offered as a choice */
  deliverableWays: readonly NotificationWay[]
}

const notificationEventWays = {
  meetingStart: {
    defaultWays: ['push', 'slack', 'mattermost', 'msTeams'],
    deliverableWays: ['push', 'slack', 'mattermost', 'msTeams']
  },
  meetingEnd: {
    defaultWays: ['email', 'slack', 'mattermost', 'msTeams'],
    deliverableWays: ['email', 'push', 'slack', 'mattermost', 'msTeams']
  },
  MEETING_STAGE_TIME_LIMIT_START: {
    defaultWays: ['slack', 'mattermost', 'msTeams'],
    deliverableWays: ['push', 'slack', 'mattermost', 'msTeams']
  },
  STANDUP_RESPONSE_SUBMITTED: {
    defaultWays: ['slack'],
    deliverableWays: ['push', 'slack']
  },
  MENTIONED: {
    defaultWays: ['app', 'push', 'slack'],
    deliverableWays: ['app', 'push', 'slack']
  },
  TASK_ASSIGNED: {
    defaultWays: ['app'],
    deliverableWays: ['app', 'push']
  },
  MEETING_STAGE_TIME_LIMIT_END: {
    defaultWays: ['app', 'push', 'slack', 'mattermost', 'msTeams'],
    deliverableWays: ['app', 'push', 'slack', 'mattermost', 'msTeams']
  },
  TEAM_HEALTH_RESPONSE_DUE: {
    defaultWays: ['app', 'push', 'slack', 'mattermost', 'msTeams'],
    deliverableWays: ['app', 'push', 'slack', 'mattermost', 'msTeams']
  },
  PAGE_SHARED: {
    defaultWays: ['app', 'email'],
    deliverableWays: ['app', 'email', 'push']
  }
} as const satisfies Record<NotificationEvent, EventWays>

export default notificationEventWays
