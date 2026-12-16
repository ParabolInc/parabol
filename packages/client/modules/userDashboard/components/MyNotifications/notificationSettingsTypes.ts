import type {MyNotifications_viewer$data} from '../../../../__generated__/MyNotifications_viewer.graphql'

export type NotificationSettings = MyNotifications_viewer$data['notificationSettings']
export type NotificationEventSetting = NotificationSettings['events'][number]
export type NotificationEvent = NotificationEventSetting['event']
export type NotificationWay = NotificationEventSetting['ways'][number]
export type TeamNotificationPreference = NotificationSettings['teams'][number]
export type OrganizationNotificationDefault = NotificationSettings['organizations'][number]
export type NotificationChannel = TeamNotificationPreference['channels'][number]
export type ChatConnection = NotificationSettings['connections'][number]
export type ChatLoginProvider = MyNotifications_viewer$data['integrationProviders'][number]
