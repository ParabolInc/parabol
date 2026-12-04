import {Suspense} from 'react'
import notificationDetailPaneQuery, {
  type NotificationDetailPaneQuery
} from '../../../__generated__/NotificationDetailPaneQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import {Loader} from '../../../utils/relay/renderLoader'
import NotificationErrorMessage from '../components/NotificationErrorMessage'
import centredPaneMessageClassName from './centredPaneMessageClassName'
import NotificationDetailPane from './NotificationDetailPane'

interface Props {
  notificationId: string
}

const centredLoader = (
  <div className={centredPaneMessageClassName}>
    <Loader />
  </div>
)

const NotificationDetailPaneRoot = ({notificationId}: Props) => {
  const queryRef = useQueryLoaderNow<NotificationDetailPaneQuery>(
    notificationDetailPaneQuery,
    {notificationId},
    'store-and-network'
  )
  return (
    <Suspense fallback={centredLoader}>
      <ErrorBoundary fallback={(error) => <NotificationErrorMessage error={error} />}>
        {queryRef ? <NotificationDetailPane queryRef={queryRef} /> : centredLoader}
      </ErrorBoundary>
    </Suspense>
  )
}

export default NotificationDetailPaneRoot
