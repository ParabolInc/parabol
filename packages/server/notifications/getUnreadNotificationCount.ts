import getKysely from '../postgres/getKysely'
import isNotificationVisible from '../postgres/isNotificationVisible'

export default async function getUnreadNotificationCount(
  viewerId: string,
  viewerTeamIds: string[]
): Promise<number> {
  const {unreadCount} = await getKysely()
    .selectFrom('Notification')
    .select(({fn}) => fn.countAll().as('unreadCount'))
    .where('userId', '=', viewerId)
    .where('status', '=', 'UNREAD')
    .where(isNotificationVisible(viewerTeamIds))
    .executeTakeFirstOrThrow()
  return Number(unreadCount)
}
