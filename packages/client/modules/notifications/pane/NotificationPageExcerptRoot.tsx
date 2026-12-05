import {Suspense} from 'react'
import notificationPageExcerptQuery, {
  type NotificationPageExcerptQuery
} from '../../../__generated__/NotificationPageExcerptQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import NotificationPageExcerpt from './NotificationPageExcerpt'

interface Props {
  notificationId: string
}

const NotificationPageExcerptRoot = ({notificationId}: Props) => {
  const queryRef = useQueryLoaderNow<NotificationPageExcerptQuery>(
    notificationPageExcerptQuery,
    {notificationId},
    'store-and-network'
  )
  return (
    <Suspense fallback={null}>
      <ErrorBoundary fallback={() => null}>
        {queryRef && <NotificationPageExcerpt queryRef={queryRef} />}
      </ErrorBoundary>
    </Suspense>
  )
}

export default NotificationPageExcerptRoot
