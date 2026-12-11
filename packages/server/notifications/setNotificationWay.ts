import {sql} from 'kysely'
import getKysely from '../postgres/getKysely'
import {selectNotificationPreferences} from '../postgres/select'
import notificationEventWays, {
  type NotificationEvent,
  type NotificationWay
} from './notificationEventWays'
import resolveNotificationWays from './resolveNotificationWays'

interface NotificationWayChoice {
  userId: string
  /** null changes the user's choice for all teams, which a team with its own choice does not follow */
  teamId: string | null
  event: NotificationEvent
  way: NotificationWay
  isOn: boolean
}

const isSameWays = (ways: readonly NotificationWay[], otherWays: readonly NotificationWay[]) =>
  ways.length === otherWays.length && ways.every((way) => otherWays.includes(way))

/** Turns one way of getting an event on or off. A choice that matches what it would inherit is not stored */
const setNotificationWay = async (choice: NotificationWayChoice) => {
  const {userId, teamId, event, way, isOn} = choice
  const pg = getKysely()
  const preferences = await selectNotificationPreferences()
    .where('userId', '=', userId)
    .where('event', '=', event)
    .execute()
  const currentWays = resolveNotificationWays(preferences, userId, teamId, event)
  const ways = isOn
    ? [...new Set([...currentWays, way])]
    : currentWays.filter((currentWay) => currentWay !== way)
  const inheritedWays = teamId
    ? resolveNotificationWays(preferences, userId, null, event)
    : notificationEventWays[event].defaultWays
  if (isSameWays(ways, inheritedWays)) {
    await pg
      .deleteFrom('NotificationPreference')
      .where('userId', '=', userId)
      .where('teamId', teamId ? '=' : 'is', teamId)
      .where('event', '=', event)
      .execute()
    return
  }
  const waysValue = sql<NotificationWay[]>`${ways}::"NotificationWayEnum"[]`
  await pg
    .insertInto('NotificationPreference')
    .values({userId, teamId, event, ways: waysValue})
    .onConflict((oc) =>
      oc.constraint('NotificationPreference_userId_teamId_event_key').doUpdateSet({ways: waysValue})
    )
    .execute()
}

export default setNotificationWay
