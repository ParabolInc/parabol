import type {
  NotificationEvent,
  NotificationEventSetting,
  NotificationWay
} from './notificationSettingsTypes'

export const getEventsWithWay = (
  eventSettings: readonly NotificationEventSetting[],
  way: NotificationWay
) => eventSettings.filter((setting) => setting.ways.includes(way)).map(({event}) => event)

/** The same settings with `way` on for exactly `events` */
export const setEventsWithWay = (
  eventSettings: readonly NotificationEventSetting[],
  way: NotificationWay,
  events: readonly NotificationEvent[]
) =>
  eventSettings.map((setting) => ({
    ...setting,
    ways: [
      ...setting.ways.filter((wayOn) => wayOn !== way),
      ...(events.includes(setting.event) ? [way] : [])
    ]
  }))
