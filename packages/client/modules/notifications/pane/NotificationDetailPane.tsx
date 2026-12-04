import graphql from 'babel-plugin-relay/macro'
import type {ReactNode} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {NotificationDetailPaneQuery} from '../../../__generated__/NotificationDetailPaneQuery.graphql'
import {cn} from '../../../ui/cn'
import SHOWN_NOTIFICATION_TYPES from '../content/shownNotificationTypes'
import NotificationDetailPicker from './NotificationDetailPicker'
import NotificationPaneNotFound from './NotificationPaneNotFound'
import useMarkReadAfterDwell from './useMarkReadAfterDwell'

interface Props {
  queryRef: PreloadedQuery<NotificationDetailPaneQuery>
  footer?: ReactNode
}

const query = graphql`
  query NotificationDetailPaneQuery($notificationId: ID!) {
    viewer {
      notification(id: $notificationId) {
        id
        status
        type
        ...NotificationDetailPicker_notification
      }
    }
  }
`

const NotificationDetailPane = ({queryRef, footer}: Props) => {
  const {viewer} = usePreloadedQuery<NotificationDetailPaneQuery>(query, queryRef)
  const {notification} = viewer
  const shownNotification =
    notification && SHOWN_NOTIFICATION_TYPES.has(notification.type) ? notification : null
  useMarkReadAfterDwell(shownNotification)
  return (
    <div
      className={cn(
        'mx-auto w-full max-w-180 px-4 sidebar-left:px-8 pt-6 sidebar-left:pt-8 pb-12 sidebar-left:pb-16',
        !shownNotification && 'my-auto'
      )}
    >
      {shownNotification ? (
        <NotificationDetailPicker notification={shownNotification} />
      ) : (
        <NotificationPaneNotFound />
      )}
      {footer}
    </div>
  )
}

export default NotificationDetailPane
