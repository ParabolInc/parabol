import {Suspense} from 'react'
import type {PastMeetingPaneQuery} from '../../../__generated__/PastMeetingPaneQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import NotificationErrorMessage from '../components/NotificationErrorMessage'
import CentredPaneLoader from '../pane/CentredPaneLoader'
import usePaneQueryRef from '../pane/usePaneQueryRef'
import PastMeetingPane from './PastMeetingPane'

interface Props {
  timelineEventId: string
}

const PastMeetingPaneRoot = ({timelineEventId}: Props) => {
  const queryRef = usePaneQueryRef<PastMeetingPaneQuery>({kind: 'meeting', id: timelineEventId})
  return (
    <Suspense fallback={<CentredPaneLoader />}>
      <ErrorBoundary fallback={(error) => <NotificationErrorMessage error={error} />}>
        <PastMeetingPane queryRef={queryRef} />
      </ErrorBoundary>
    </Suspense>
  )
}

export default PastMeetingPaneRoot
