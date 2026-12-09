import {Suspense} from 'react'
import whatsNewPaneQuery, {
  type WhatsNewPaneQuery
} from '../../../__generated__/WhatsNewPaneQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import NotificationErrorMessage from '../components/NotificationErrorMessage'
import CentredPaneLoader from '../pane/CentredPaneLoader'
import WhatsNewSelectedEntryPane from './WhatsNewSelectedEntryPane'

interface Props {
  whatsNewEntryId: string
}

const WhatsNewPaneRoot = ({whatsNewEntryId}: Props) => {
  const queryRef = useQueryLoaderNow<WhatsNewPaneQuery>(whatsNewPaneQuery, {}, 'store-and-network')
  return (
    <Suspense fallback={<CentredPaneLoader />}>
      <ErrorBoundary fallback={(error) => <NotificationErrorMessage error={error} />}>
        {queryRef ? (
          <WhatsNewSelectedEntryPane queryRef={queryRef} whatsNewEntryId={whatsNewEntryId} />
        ) : (
          <CentredPaneLoader />
        )}
      </ErrorBoundary>
    </Suspense>
  )
}

export default WhatsNewPaneRoot
