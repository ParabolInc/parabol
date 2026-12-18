import type {Notificationeventenum, Notificationwayenum} from '../postgres/types/pg'
import getVapidKeys from './getVapidKeys'

export type NotificationEvent = Notificationeventenum
export type NotificationWay = Notificationwayenum
export type ChatService = Extract<NotificationWay, 'slack' | 'mattermost' | 'msTeams'>
/** What a team's meetings post to a chat tool */
export type ChatNotificationEvent = Extract<
  NotificationEvent,
  | 'meetingStart'
  | 'meetingEnd'
  | 'MEETING_STAGE_TIME_LIMIT_START'
  | 'MEETING_STAGE_TIME_LIMIT_END'
  | 'STANDUP_RESPONSE_SUBMITTED'
  | 'TEAM_HEALTH_RESPONSE_DUE'
>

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
    defaultWays: ['app', 'email', 'push', 'slack'],
    deliverableWays: ['app', 'email', 'push', 'slack']
  },
  TASK_ASSIGNED: {
    defaultWays: ['app', 'email'],
    deliverableWays: ['app', 'email', 'push']
  },
  MEETING_STAGE_TIME_LIMIT_END: {
    defaultWays: ['app', 'push', 'slack', 'mattermost', 'msTeams'],
    deliverableWays: ['app', 'push', 'slack', 'mattermost', 'msTeams']
  },
  TEAM_HEALTH_RESPONSE_DUE: {
    defaultWays: ['app', 'email', 'push', 'slack', 'mattermost', 'msTeams'],
    deliverableWays: ['app', 'email', 'push', 'slack', 'mattermost', 'msTeams']
  },
  PAGE_SHARED: {
    defaultWays: ['app', 'email'],
    deliverableWays: ['app', 'email', 'push']
  },
  MEETING_ENDING_SOON: {
    defaultWays: ['app'],
    deliverableWays: ['app']
  }
} as const satisfies Record<NotificationEvent, EventWays>

/** In the order the settings list them: what a team's meetings send, then what is about the user */
export const notificationEvents = Object.keys(notificationEventWays) as NotificationEvent[]

/** Push is only deliverable on a server that has the keys to sign it */
export const isDeliverable = (event: NotificationEvent, way: NotificationWay) =>
  (notificationEventWays[event].deliverableWays as readonly NotificationWay[]).includes(way) &&
  (way !== 'push' || !!getVapidKeys())

export default notificationEventWays
