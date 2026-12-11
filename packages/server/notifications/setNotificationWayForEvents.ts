import {sql} from 'kysely'
import getKysely from '../postgres/getKysely'
import {selectNotificationPreferences} from '../postgres/select'
import notificationEventWays, {
  isDeliverable,
  type NotificationEvent,
  type NotificationWay,
  notificationEvents
} from './notificationEventWays'
import resolveNotificationWays from './resolveNotificationWays'

interface NotificationWayEvents {
  userId: string
  /** null changes the user's choices for all teams, which a team with its own choices does not follow */
  teamId: string | null
  way: NotificationWay
  events: readonly NotificationEvent[]
}

const isSameWays = (ways: readonly NotificationWay[], otherWays: readonly NotificationWay[]) =>
  ways.length === otherWays.length && ways.every((way) => otherWays.includes(way))

/**
 * Leaves one way on for exactly these events and off for every other event it can deliver.
 * A team ends up with its own choice for every event, so it shows what it sends whatever the all-teams choices become.
 * An all-teams choice equal to the default is not stored, so it keeps following the default
 */
const setNotificationWayForEvents = async ({
  userId,
  teamId,
  way,
  events
}: NotificationWayEvents) => {
  const pg = getKysely()
  const preferences = await selectNotificationPreferences().where('userId', '=', userId).execute()
  const eventWays = notificationEvents.map((event) => {
    const currentWays = resolveNotificationWays(preferences, userId, teamId, event)
    const otherWays = currentWays.filter((currentWay) => currentWay !== way)
    const isOn = isDeliverable(event, way) ? events.includes(event) : currentWays.includes(way)
    return {event, ways: isOn ? [...otherWays, way] : otherWays}
  })
  const defaultEvents = teamId
    ? []
    : eventWays
        .filter(({event, ways}) => isSameWays(ways, notificationEventWays[event].defaultWays))
        .map(({event}) => event)
  const storedEventWays = eventWays.filter(({event}) => !defaultEvents.includes(event))
  await pg.transaction().execute(async (trx) => {
    if (defaultEvents.length > 0) {
      await trx
        .deleteFrom('NotificationPreference')
        .where('userId', '=', userId)
        .where('teamId', 'is', null)
        .where('event', 'in', defaultEvents)
        .execute()
    }
    if (storedEventWays.length === 0) return
    await trx
      .insertInto('NotificationPreference')
      .values(
        storedEventWays.map(({event, ways}) => ({
          userId,
          teamId,
          event,
          ways: sql<NotificationWay[]>`${ways}::"NotificationWayEnum"[]`
        }))
      )
      .onConflict((oc) =>
        oc
          .constraint('NotificationPreference_userId_teamId_event_key')
          .doUpdateSet(({ref}) => ({ways: ref('excluded.ways')}))
      )
      .execute()
  })
}

export default setNotificationWayForEvents
