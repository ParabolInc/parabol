import {Suspense} from 'react'
import notificationDetailPaneQuery, {
  type NotificationDetailPaneQuery
} from '../../../__generated__/NotificationDetailPaneQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import NotificationErrorMessage from '../components/NotificationErrorMessage'
import type {NotificationBurst} from '../groupNotificationBursts'
import CentredPaneLoader from './CentredPaneLoader'
import NotificationDetailPane from './NotificationDetailPane'

interface Props {
  notificationId: string
  burst: NotificationBurst | null
}

const NotificationDetailPaneRoot = ({notificationId, burst}: Props) => {
  const queryRef = useQueryLoaderNow<NotificationDetailPaneQuery>(
    notificationDetailPaneQuery,
    {notificationId},
    'store-and-network'
  )
  return (
    <Suspense fallback={<CentredPaneLoader />}>
      <ErrorBoundary fallback={(error) => <NotificationErrorMessage error={error} />}>
        {queryRef ? (
          <NotificationDetailPane queryRef={queryRef} burst={burst} />
        ) : (
          <CentredPaneLoader />
        )}
      </ErrorBoundary>
    </Suspense>
  )
}

export default NotificationDetailPaneRoot
