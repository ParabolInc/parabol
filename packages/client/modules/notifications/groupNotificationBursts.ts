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

interface BurstInProgress {
  newest: InboxNotification
  members: BurstMember[]
}

const getCreatedTime = ({createdAt}: InboxNotification) => Date.parse(createdAt)

const isWithinBurstWindow = (newest: InboxNotification, notification: InboxNotification) =>
  getCreatedTime(newest) - getCreatedTime(notification) <= BURST_WINDOW_MS

const toBurstRow = ({newest, members}: BurstInProgress): InboxNotification => {
  const memberNotifications = members.map(({notification}) => notification)
  const unreadIds = memberNotifications.filter(({status}) => status === 'UNREAD').map(({id}) => id)
  const memberSearchTexts = memberNotifications.map(({searchText}) => searchText)
  const organizationName = members[0]!.candidate.organizationName
  return {
    ...newest,
    status: unreadIds.length > 0 ? 'UNREAD' : newest.status,
    searchText: [...memberSearchTexts, organizationName].join('\n'),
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
  const latestBurstBySource = new Map<string, BurstInProgress>()
  const burstsByNewestId = new Map<string, BurstInProgress>()
  for (const member of membersNewestFirst) {
    const {evictorId, organizationId} = member.candidate
    const sourceKey = JSON.stringify([evictorId, organizationId])
    const latestBurst = latestBurstBySource.get(sourceKey)
    if (latestBurst && isWithinBurstWindow(latestBurst.newest, member.notification)) {
      latestBurst.members.push(member)
      continue
    }
    const startedBurst = {newest: member.notification, members: [member]}
    latestBurstBySource.set(sourceKey, startedBurst)
    burstsByNewestId.set(member.notification.id, startedBurst)
  }
  return notifications.flatMap((notification) => {
    if (!notification.burstCandidate) return [notification]
    const burstInProgress = burstsByNewestId.get(notification.id)
    if (!burstInProgress) return []
    return [burstInProgress.members.length > 1 ? toBurstRow(burstInProgress) : notification]
  })
}

export default groupNotificationBursts
