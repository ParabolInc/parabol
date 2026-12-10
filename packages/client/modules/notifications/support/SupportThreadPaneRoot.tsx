import {Suspense} from 'react'
import supportThreadPaneQuery, {
  type SupportThreadPaneQuery
} from '../../../__generated__/SupportThreadPaneQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import NotificationErrorMessage from '../components/NotificationErrorMessage'
import CentredPaneLoader from '../pane/CentredPaneLoader'
import SupportThreadSelectedPane from './SupportThreadSelectedPane'

interface Props {
  supportThreadId: string
}

const SupportThreadPaneRoot = ({supportThreadId}: Props) => {
  const queryRef = useQueryLoaderNow<SupportThreadPaneQuery>(
    supportThreadPaneQuery,
    {threadId: supportThreadId},
    'store-and-network'
  )
  return (
    <Suspense fallback={<CentredPaneLoader />}>
      <ErrorBoundary fallback={(error) => <NotificationErrorMessage error={error} />}>
        {queryRef ? <SupportThreadSelectedPane queryRef={queryRef} /> : <CentredPaneLoader />}
      </ErrorBoundary>
    </Suspense>
  )
}

export default SupportThreadPaneRoot
