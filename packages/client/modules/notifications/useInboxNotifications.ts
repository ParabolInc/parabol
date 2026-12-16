import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {useFragment} from 'react-relay'
import type {NotificationListRow_notification$key} from '../../__generated__/NotificationListRow_notification.graphql'
import type {
  NotificationStatusEnum,
  useInboxNotifications_viewer$key
} from '../../__generated__/useInboxNotifications_viewer.graphql'
import type {NotificationBurstCandidate} from './getNotificationBurstCandidate'
import type {NotificationScope} from './getNotificationScope'
import type {NotificationBurst} from './groupNotificationBursts'
import listNotificationNode from './listNotificationNode'

export interface InboxNotification {
  id: string
  status: NotificationStatusEnum
  createdAt: string
  searchText: string
  scope: NotificationScope | null
  burstCandidate: NotificationBurstCandidate | null
  burst: NotificationBurst | null
  notificationRef: NotificationListRow_notification$key
}

const useInboxNotifications = (viewerRef: useInboxNotifications_viewer$key) => {
  const {unreadNotificationCount, teams, notificationList} = useFragment(
    graphql`
      fragment useInboxNotifications_viewer on User {
        unreadNotificationCount
        teams {
          id
        }
        notificationList(first: $first, readAfter: $readAfter)
          @connection(key: "useInboxNotifications_notificationList", filters: []) {
          edges {
            node {
              id
              status
              type
              createdAt
              ...NotificationListRow_notification
              ...getNotificationFacets_notification
            }
          }
          pageInfo {
            hasNextPage
          }
        }
      }
    `,
    viewerRef
  )
  const viewerTeamIds: ReadonlySet<string> = useMemo(
    () => new Set(teams.map(({id}) => id)),
    [teams]
  )
  const {notifications, leftTeamNotificationIds} = useMemo(() => {
    const droppedNotificationIds = new Set<string>()
    const visibleNotifications = notificationList.edges.flatMap(({node}): InboxNotification[] => {
      if (!node) return []
      const listing = listNotificationNode(node, viewerTeamIds)
      if (listing.kind === 'leftTeam') droppedNotificationIds.add(listing.id)
      return listing.kind === 'listed' ? [listing.notification] : []
    })
    return {notifications: visibleNotifications, leftTeamNotificationIds: droppedNotificationIds}
  }, [notificationList, viewerTeamIds])
  const newestLoadedCreatedAt = notificationList.edges.reduce<string | null>(
    (newestCreatedAt, {node}) =>
      node && (newestCreatedAt === null || Date.parse(node.createdAt) > Date.parse(newestCreatedAt))
        ? node.createdAt
        : newestCreatedAt,
    null
  )
  return {
    notifications,
    unreadNotificationCount,
    viewerTeamIds,
    leftTeamNotificationIds,
    hasMoreThanCap: notificationList.pageInfo.hasNextPage,
    newestLoadedCreatedAt
  }
}

export default useInboxNotifications
