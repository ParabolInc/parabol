import graphql from 'babel-plugin-relay/macro'
import type {ReactNode} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {NotificationDetailPaneQuery} from '../../../__generated__/NotificationDetailPaneQuery.graphql'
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
        ...NotificationDetailPicker_notification
      }
    }
  }
`

const NotificationDetailPane = ({queryRef, footer}: Props) => {
  const {viewer} = usePreloadedQuery<NotificationDetailPaneQuery>(query, queryRef)
  const {notification} = viewer
  useMarkReadAfterDwell(notification ?? null)
  return (
    <div className='mx-auto w-full max-w-180 px-4 sidebar-left:px-8 pt-6 sidebar-left:pt-8 pb-12 sidebar-left:pb-16'>
      {notification ? (
        <NotificationDetailPicker notification={notification} />
      ) : (
        <NotificationPaneNotFound />
      )}
      {footer}
    </div>
  )
}

export default NotificationDetailPane
