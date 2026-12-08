import {Suspense} from 'react'
import pastMeetingSummaryExcerptQuery, {
  type PastMeetingSummaryExcerptQuery
} from '../../../__generated__/PastMeetingSummaryExcerptQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import PastMeetingSummaryExcerpt from './PastMeetingSummaryExcerpt'

interface Props {
  timelineEventId: string
}

const PastMeetingSummaryExcerptRoot = ({timelineEventId}: Props) => {
  const queryRef = useQueryLoaderNow<PastMeetingSummaryExcerptQuery>(
    pastMeetingSummaryExcerptQuery,
    {timelineEventId},
    'store-and-network'
  )
  return (
    <Suspense fallback={null}>
      <ErrorBoundary fallback={() => null}>
        {queryRef && <PastMeetingSummaryExcerpt queryRef={queryRef} />}
      </ErrorBoundary>
    </Suspense>
  )
}

export default PastMeetingSummaryExcerptRoot
