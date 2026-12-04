import {Suspense} from 'react'
import notificationDetailPaneQuery, {
  type NotificationDetailPaneQuery
} from '../../../__generated__/NotificationDetailPaneQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import {Loader} from '../../../utils/relay/renderLoader'
import NotificationErrorMessage from '../components/NotificationErrorMessage'
import NotificationDetailPane from './NotificationDetailPane'

interface Props {
  notificationId: string
}

const NotificationDetailPaneRoot = ({notificationId}: Props) => {
  const queryRef = useQueryLoaderNow<NotificationDetailPaneQuery>(
    notificationDetailPaneQuery,
    {notificationId},
    'store-and-network'
  )
  return (
    <Suspense fallback={<Loader />}>
      <ErrorBoundary
        fallback={(error) => <NotificationErrorMessage error={error} className='p-6' />}
      >
        {queryRef ? <NotificationDetailPane queryRef={queryRef} /> : <Loader />}
      </ErrorBoundary>
    </Suspense>
  )
}

export default NotificationDetailPaneRoot
