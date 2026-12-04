import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {useFragment} from 'react-relay'
import type {NotificationListRow_notification$key} from '../../__generated__/NotificationListRow_notification.graphql'
import type {
  NotificationStatusEnum,
  useInboxNotifications_viewer$key
} from '../../__generated__/useInboxNotifications_viewer.graphql'
import SHOWN_NOTIFICATION_TYPES from './content/shownNotificationTypes'
import getNotificationFacets from './getNotificationFacets'

export interface InboxNotification {
  id: string
  status: NotificationStatusEnum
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
  const notifications = useMemo(
    () =>
      notificationList.edges.flatMap(({node}): InboxNotification[] => {
        if (!node || !SHOWN_NOTIFICATION_TYPES.has(node.type)) return []
        const {meetingTeamId} = getNotificationFacets(node)
        if (meetingTeamId && !viewerTeamIds.has(meetingTeamId)) return []
        return [{id: node.id, status: node.status, notificationRef: node}]
      }),
    [notificationList, viewerTeamIds]
  )
  const newestLoadedCreatedAt =
    notificationList.edges.find(({node}) => node)?.node?.createdAt ?? null
  return {
    notifications,
    unreadNotificationCount,
    viewerTeamIds,
    hasMoreThanCap: notificationList.pageInfo.hasNextPage,
    newestLoadedCreatedAt
  }
}

export default useInboxNotifications
