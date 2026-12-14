import getKysely from '../postgres/getKysely'
import type {ChatService} from './notificationEventWays'

interface TeamChannel {
  userId: string
  teamId: string
  service: ChatService
  /** The login the channel posts with */
  integrationId: number
  /** null for a webhook, which only ever posts to the channel it was made for */
  channelId: string | null
  /** Where a chat tool sends the member's own alerts from this team instead of a direct message. Left as it is when absent */
  directChannelId?: string | null
}

/** Sets where a person's chat tool posts for one team */
const upsertTeamNotificationChannel = async (teamChannel: TeamChannel) => {
  const {integrationId, channelId, directChannelId} = teamChannel
  await getKysely()
    .insertInto('NotificationChannel')
    .values(teamChannel)
    .onConflict((oc) =>
      oc
        .columns(['userId', 'teamId', 'service'])
        .where('teamId', 'is not', null)
        .doUpdateSet({integrationId, channelId, directChannelId})
    )
    .execute()
}

export default upsertTeamNotificationChannel
