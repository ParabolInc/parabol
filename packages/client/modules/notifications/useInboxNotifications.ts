import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {useFragment} from 'react-relay'
import type {NotificationListRow_notification$key} from '../../__generated__/NotificationListRow_notification.graphql'
import type {
  NotificationStatusEnum,
  useInboxNotifications_viewer$key
} from '../../__generated__/useInboxNotifications_viewer.graphql'
import SHOWN_NOTIFICATION_TYPES from './content/shownNotificationTypes'

export interface InboxNotification {
  id: string
  status: NotificationStatusEnum
  notificationRef: NotificationListRow_notification$key
}

const useInboxNotifications = (viewerRef: useInboxNotifications_viewer$key) => {
  const {unreadNotificationCount, notificationList} = useFragment(
    graphql`
      fragment useInboxNotifications_viewer on User {
        unreadNotificationCount
        notificationList(first: $first, readAfter: $readAfter)
          @connection(key: "useInboxNotifications_notificationList", filters: []) {
          edges {
            node {
              id
              status
              type
              ...NotificationListRow_notification
            }
          }
        }
      }
    `,
    viewerRef
  )
  const notifications = useMemo(
    () =>
      notificationList.edges.flatMap(({node}): InboxNotification[] =>
        node && SHOWN_NOTIFICATION_TYPES.has(node.type)
          ? [{id: node.id, status: node.status, notificationRef: node}]
          : []
      ),
    [notificationList]
  )
  return {notifications, unreadNotificationCount}
}

export default useInboxNotifications
