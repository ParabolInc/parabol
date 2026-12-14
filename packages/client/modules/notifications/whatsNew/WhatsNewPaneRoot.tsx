import {Suspense} from 'react'
import type {WhatsNewPaneQuery} from '../../../__generated__/WhatsNewPaneQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import NotificationErrorMessage from '../components/NotificationErrorMessage'
import CentredPaneLoader from '../pane/CentredPaneLoader'
import usePaneQueryRef from '../pane/usePaneQueryRef'
import WhatsNewSelectedEntryPane from './WhatsNewSelectedEntryPane'

interface Props {
  whatsNewEntryId: string
}

const WhatsNewPaneRoot = ({whatsNewEntryId}: Props) => {
  const queryRef = usePaneQueryRef<WhatsNewPaneQuery>({kind: 'whatsNew', id: whatsNewEntryId})
  return (
    <Suspense fallback={<CentredPaneLoader />}>
      <ErrorBoundary fallback={(error) => <NotificationErrorMessage error={error} />}>
        <WhatsNewSelectedEntryPane queryRef={queryRef} whatsNewEntryId={whatsNewEntryId} />
      </ErrorBoundary>
    </Suspense>
  )
}

export default WhatsNewPaneRoot
