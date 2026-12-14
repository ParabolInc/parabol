import getKysely from '../postgres/getKysely'
import type {ChatService} from './notificationEventWays'

interface PlaceChannel {
  userId: string
  place: {teamId: string} | {orgId: string}
  /** Where the place posts. Absent leaves it with no channel of its own */
  channel?: {
    service: ChatService
    integrationId: number
    channelId: string | null
    channelName: string | null
  } | null
  /** For a team: post nowhere, instead of falling back to its organization's default */
  hasNoChannel?: boolean
}

/**
 * A team or an organization posts to one channel, so choosing one replaces whatever each chat tool had there.
 * A new Slack channel sends the member's own alerts to them directly, wherever the old one sent them
 */
const replaceNotificationChannels = async ({
  userId,
  place,
  channel,
  hasNoChannel
}: PlaceChannel) => {
  const placeColumn = 'teamId' in place ? 'teamId' : 'orgId'
  const placeId = 'teamId' in place ? place.teamId : place.orgId
  await getKysely()
    .transaction()
    .execute(async (trx) => {
      await trx
        .deleteFrom('NotificationChannel')
        .where('userId', '=', userId)
        .where(placeColumn, '=', placeId)
        .execute()
      if (channel) {
        await trx
          .insertInto('NotificationChannel')
          .values({userId, ...place, ...channel})
          .execute()
      } else if (hasNoChannel) {
        await trx
          .insertInto('NotificationChannel')
          .values({userId, ...place})
          .execute()
      }
    })
}

export default replaceNotificationChannels
