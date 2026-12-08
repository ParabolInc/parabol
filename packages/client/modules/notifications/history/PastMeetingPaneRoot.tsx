import {Suspense} from 'react'
import pastMeetingPaneQuery, {
  type PastMeetingPaneQuery
} from '../../../__generated__/PastMeetingPaneQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import NotificationErrorMessage from '../components/NotificationErrorMessage'
import CentredPaneLoader from '../pane/CentredPaneLoader'
import PastMeetingPane from './PastMeetingPane'

interface Props {
  timelineEventId: string
}

const PastMeetingPaneRoot = ({timelineEventId}: Props) => {
  const queryRef = useQueryLoaderNow<PastMeetingPaneQuery>(
    pastMeetingPaneQuery,
    {timelineEventId},
    'store-and-network'
  )
  return (
    <Suspense fallback={<CentredPaneLoader />}>
      <ErrorBoundary fallback={(error) => <NotificationErrorMessage error={error} />}>
        {queryRef ? <PastMeetingPane queryRef={queryRef} /> : <CentredPaneLoader />}
      </ErrorBoundary>
    </Suspense>
  )
}

export default PastMeetingPaneRoot
