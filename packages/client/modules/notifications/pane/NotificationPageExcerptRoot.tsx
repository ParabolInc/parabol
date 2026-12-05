import {lazy, Suspense} from 'react'
import notificationPageExcerptQuery, {
  type NotificationPageExcerptQuery
} from '../../../__generated__/NotificationPageExcerptQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'

const NotificationPageExcerpt = lazy(
  () => import(/* webpackChunkName: 'NotificationPageExcerpt' */ './NotificationPageExcerpt')
)

interface Props {
  notificationId: string
}

const excerptSpace = <div className='mt-2 h-[22px]' />

const NotificationPageExcerptRoot = ({notificationId}: Props) => {
  const queryRef = useQueryLoaderNow<NotificationPageExcerptQuery>(
    notificationPageExcerptQuery,
    {notificationId},
    'store-and-network'
  )
  return (
    <Suspense fallback={excerptSpace}>
      <ErrorBoundary fallback={() => null}>
        {queryRef ? <NotificationPageExcerpt queryRef={queryRef} /> : excerptSpace}
      </ErrorBoundary>
    </Suspense>
  )
}

export default NotificationPageExcerptRoot
