import {Suspense} from 'react'
import type {SupportThreadPaneQuery} from '../../../__generated__/SupportThreadPaneQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import NotificationErrorMessage from '../components/NotificationErrorMessage'
import CentredPaneLoader from '../pane/CentredPaneLoader'
import usePaneQueryRef from '../pane/usePaneQueryRef'
import SupportThreadSelectedPane from './SupportThreadSelectedPane'

interface Props {
  supportThreadId: string
}

const SupportThreadPaneRoot = ({supportThreadId}: Props) => {
  const queryRef = usePaneQueryRef<SupportThreadPaneQuery>({
    kind: 'supportThread',
    id: supportThreadId
  })
  return (
    <Suspense fallback={<CentredPaneLoader />}>
      <ErrorBoundary fallback={(error) => <NotificationErrorMessage error={error} />}>
        <SupportThreadSelectedPane queryRef={queryRef} />
      </ErrorBoundary>
    </Suspense>
  )
}

export default SupportThreadPaneRoot
