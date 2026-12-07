import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {useFragment} from 'react-relay'
import type {NotificationListRow_notification$key} from '../../__generated__/NotificationListRow_notification.graphql'
import type {
  NotificationStatusEnum,
  useInboxNotifications_viewer$key
} from '../../__generated__/useInboxNotifications_viewer.graphql'
import SHOWN_NOTIFICATION_TYPES from './content/shownNotificationTypes'
import type {NotificationBurstCandidate} from './getNotificationBurstCandidate'
import getNotificationFacets from './getNotificationFacets'
import type {NotificationScope} from './getNotificationScope'
import type {NotificationBurst} from './groupNotificationBursts'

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
      if (!node || !SHOWN_NOTIFICATION_TYPES.has(node.type)) return []
      const {meetingTeamId, searchText, scope, burstCandidate} = getNotificationFacets(node)
      const {id, status, createdAt} = node
      if (meetingTeamId && !viewerTeamIds.has(meetingTeamId)) {
        droppedNotificationIds.add(id)
        return []
      }
      return [
        {
          id,
          status,
          createdAt,
          searchText,
          scope,
          burstCandidate,
          burst: null,
          notificationRef: node
        }
      ]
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
