import type {DataLoaderWorker} from '../graphql/graphql'
import getKysely from '../postgres/getKysely'
import isNotificationVisible from '../postgres/isNotificationVisible'
import getUnreadSupportMessageCount from '../support/getUnreadSupportMessageCount'
import getWhatsNewForUser from '../whatsNew/getWhatsNewForUser'

export default async function getUnreadNotificationCount(
  viewerId: string,
  viewerTeamIds: string[],
  dataLoader: DataLoaderWorker,
  isSupportCounted = false
): Promise<number> {
  const [{unreadCount}, userEntries, unreadSupportMessageCount] = await Promise.all([
    getKysely()
      .selectFrom('Notification')
      .select(({fn}) => fn.countAll().as('unreadCount'))
      .where('userId', '=', viewerId)
      .where('status', '=', 'UNREAD')
      .where(isNotificationVisible(viewerTeamIds))
      .executeTakeFirstOrThrow(),
    getWhatsNewForUser(viewerId, dataLoader),
    isSupportCounted ? getUnreadSupportMessageCount(viewerId, dataLoader) : 0
  ])
  return (
    Number(unreadCount) +
    userEntries.filter(({readAt}) => readAt === null).length +
    unreadSupportMessageCount
  )
}
