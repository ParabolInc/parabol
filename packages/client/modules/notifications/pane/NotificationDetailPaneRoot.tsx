import {Suspense} from 'react'
import type {NotificationDetailPaneQuery} from '../../../__generated__/NotificationDetailPaneQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import NotificationErrorMessage from '../components/NotificationErrorMessage'
import type {NotificationBurst} from '../groupNotificationBursts'
import CentredPaneLoader from './CentredPaneLoader'
import NotificationDetailPane from './NotificationDetailPane'
import usePaneQueryRef from './usePaneQueryRef'

interface Props {
  notificationId: string
  burst: NotificationBurst | null
}

const NotificationDetailPaneRoot = ({notificationId, burst}: Props) => {
  const queryRef = usePaneQueryRef<NotificationDetailPaneQuery>({
    kind: 'notification',
    id: notificationId
  })
  return (
    <Suspense fallback={<CentredPaneLoader />}>
      <ErrorBoundary fallback={(error) => <NotificationErrorMessage error={error} />}>
        <NotificationDetailPane queryRef={queryRef} burst={burst} />
      </ErrorBoundary>
    </Suspense>
  )
}

export default NotificationDetailPaneRoot
