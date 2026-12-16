import {sql} from 'kysely'
import getKysely from '../postgres/getKysely'
import {selectNotificationPreferences} from '../postgres/select'
import {type NotificationWay, notificationEvents} from './notificationEventWays'
import resolveNotificationWays from './resolveNotificationWays'

/**
 * A team either follows the user's choices for all teams or keeps its own for every event.
 * Its own start as a copy of what it sends today, so nothing changes until the user changes it
 */
const setTeamFollowsAllTeams = async (userId: string, teamId: string, followsAllTeams: boolean) => {
  const pg = getKysely()
  if (followsAllTeams) {
    await pg
      .deleteFrom('NotificationPreference')
      .where('userId', '=', userId)
      .where('teamId', '=', teamId)
      .execute()
    return
  }
  const preferences = await selectNotificationPreferences().where('userId', '=', userId).execute()
  await pg
    .insertInto('NotificationPreference')
    .values(
      notificationEvents.map((event) => ({
        userId,
        teamId,
        event,
        ways: sql<
          NotificationWay[]
        >`${resolveNotificationWays(preferences, userId, teamId, event)}::"NotificationWayEnum"[]`
      }))
    )
    .onConflict((oc) => oc.constraint('NotificationPreference_userId_teamId_event_key').doNothing())
    .execute()
}

export default setTeamFollowsAllTeams
