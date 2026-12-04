import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {NotificationDetailPaneQuery} from '../../../__generated__/NotificationDetailPaneQuery.graphql'
import SHOWN_NOTIFICATION_TYPES from '../content/shownNotificationTypes'
import NotificationDetailPicker from './NotificationDetailPicker'
import NotificationPaneNotFound from './NotificationPaneNotFound'
import useMarkReadAfterDwell from './useMarkReadAfterDwell'

interface Props {
  queryRef: PreloadedQuery<NotificationDetailPaneQuery>
}

const query = graphql`
  query NotificationDetailPaneQuery($notificationId: ID!) {
    viewer {
      ...NotificationDetailPicker_viewer
      notification(id: $notificationId) {
        id
        status
        type
        ...NotificationDetailPicker_notification
      }
    }
  }
`

const NotificationDetailPane = ({queryRef}: Props) => {
  const {viewer} = usePreloadedQuery<NotificationDetailPaneQuery>(query, queryRef)
  const {notification} = viewer
  const shownNotification =
    notification && SHOWN_NOTIFICATION_TYPES.has(notification.type) ? notification : null
  useMarkReadAfterDwell(shownNotification)
  return shownNotification ? (
    <NotificationDetailPicker notification={shownNotification} viewer={viewer} />
  ) : (
    <NotificationPaneNotFound />
  )
}

export default NotificationDetailPane
