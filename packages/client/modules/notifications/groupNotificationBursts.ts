import sortByISO8601Date from '../../utils/sortByISO8601Date'
import type {NotificationBurstCandidate} from './getNotificationBurstCandidate'
import type {InboxNotification} from './useInboxNotifications'

export const BURST_WINDOW_MS = 60_000

export interface NotificationBurst {
  notificationIds: readonly string[]
  unreadIds: readonly string[]
  teamNames: readonly string[]
}

interface BurstMember {
  notification: InboxNotification
  candidate: NotificationBurstCandidate
}

interface Burst {
  newest: InboxNotification
  members: BurstMember[]
}

const getCreatedTime = ({createdAt}: InboxNotification) => Date.parse(createdAt)

const isWithinBurstWindow = (newest: InboxNotification, notification: InboxNotification) =>
  getCreatedTime(newest) - getCreatedTime(notification) <= BURST_WINDOW_MS

const toBurstRow = ({newest, members}: Burst): InboxNotification => {
  const memberNotifications = members.map(({notification}) => notification)
  const unreadIds = memberNotifications.filter(({status}) => status === 'UNREAD').map(({id}) => id)
  return {
    ...newest,
    status: unreadIds.length > 0 ? 'UNREAD' : newest.status,
    searchText: memberNotifications.map(({searchText}) => searchText).join('\n'),
    burst: {
      notificationIds: memberNotifications.map(({id}) => id),
      unreadIds,
      teamNames: members.map(({candidate}) => candidate.teamName)
    }
  }
}

const groupNotificationBursts = (
  notifications: readonly InboxNotification[]
): readonly InboxNotification[] => {
  const membersNewestFirst = notifications
    .flatMap((notification) => {
      const {burstCandidate: candidate} = notification
      return candidate ? [{notification, candidate}] : []
    })
    .sort((first, second) =>
      sortByISO8601Date(second.notification.createdAt, first.notification.createdAt)
    )
  const latestBurstBySource = new Map<string, Burst>()
  const burstsByNewestId = new Map<string, Burst>()
  for (const member of membersNewestFirst) {
    const {evictorId, organizationId} = member.candidate
    const sourceKey = JSON.stringify([evictorId, organizationId])
    const latestBurst = latestBurstBySource.get(sourceKey)
    if (latestBurst && isWithinBurstWindow(latestBurst.newest, member.notification)) {
      latestBurst.members.push(member)
      continue
    }
    const burst = {newest: member.notification, members: [member]}
    latestBurstBySource.set(sourceKey, burst)
    burstsByNewestId.set(member.notification.id, burst)
  }
  return notifications.flatMap((notification) => {
    if (!notification.burstCandidate) return [notification]
    const burst = burstsByNewestId.get(notification.id)
    if (!burst) return []
    return [burst.members.length > 1 ? toBurstRow(burst) : notification]
  })
}

export default groupNotificationBursts
