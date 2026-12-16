import sortByISO8601Date from '../../utils/sortByISO8601Date'
import type {NotificationBurstCandidate} from './getNotificationBurstCandidate'
import type {InboxNotification} from './useInboxNotifications'

export const BURST_WINDOW_MS = 60_000

export interface NotificationBurst {
  notificationIds: readonly string[]
  unreadIds: readonly string[]
  teamNames: readonly string[]
}

interface BurstMember<Listed extends InboxNotification> {
  notification: Listed
  candidate: NotificationBurstCandidate
}

interface BurstInProgress<Listed extends InboxNotification> {
  newest: Listed
  members: BurstMember<Listed>[]
}

const getCreatedTime = ({createdAt}: InboxNotification) => Date.parse(createdAt)

const isWithinBurstWindow = (newest: InboxNotification, notification: InboxNotification) =>
  getCreatedTime(newest) - getCreatedTime(notification) <= BURST_WINDOW_MS

const toBurstRow = <Listed extends InboxNotification>({
  newest,
  members
}: BurstInProgress<Listed>): Listed => {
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

const groupNotificationBursts = <
  Listed extends InboxNotification,
  Other extends {burstCandidate: null} = never
>(
  rows: readonly (Listed | NoInfer<Other>)[]
): readonly (Listed | Other)[] => {
  const membersNewestFirst = rows
    .flatMap((row) => {
      const {burstCandidate: candidate} = row
      return candidate ? [{notification: row, candidate}] : []
    })
    .sort((first, second) =>
      sortByISO8601Date(second.notification.createdAt, first.notification.createdAt)
    )
  const latestBurstBySource = new Map<string, BurstInProgress<Listed>>()
  const burstsByNewestId = new Map<string, BurstInProgress<Listed>>()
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
  return rows.flatMap((row) => {
    if (!row.burstCandidate) return [row]
    const burstInProgress = burstsByNewestId.get(row.id)
    if (!burstInProgress) return []
    return [burstInProgress.members.length > 1 ? toBurstRow(burstInProgress) : row]
  })
}

export default groupNotificationBursts
