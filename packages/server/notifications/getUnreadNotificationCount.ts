import type {DataLoaderWorker} from '../graphql/graphql'
import getKysely from '../postgres/getKysely'
import isNotificationVisible from '../postgres/isNotificationVisible'
import getWhatsNewForUser from '../whatsNew/getWhatsNewForUser'

export default async function getUnreadNotificationCount(
  viewerId: string,
  viewerTeamIds: string[],
  dataLoader: DataLoaderWorker
): Promise<number> {
  const [{unreadCount}, userEntries] = await Promise.all([
    getKysely()
      .selectFrom('Notification')
      .select(({fn}) => fn.countAll().as('unreadCount'))
      .where('userId', '=', viewerId)
      .where('status', '=', 'UNREAD')
      .where(isNotificationVisible(viewerTeamIds))
      .executeTakeFirstOrThrow(),
    getWhatsNewForUser(viewerId, dataLoader)
  ])
  return Number(unreadCount) + userEntries.filter(({readAt}) => readAt === null).length
}
