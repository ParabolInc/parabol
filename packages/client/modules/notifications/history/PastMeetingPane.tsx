import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {PastMeetingPaneQuery} from '../../../__generated__/PastMeetingPaneQuery.graphql'
import HistoryPaneNotFound from './HistoryPaneNotFound'
import PastMeetingPaneBody from './PastMeetingPaneBody'

interface Props {
  queryRef: PreloadedQuery<PastMeetingPaneQuery>
}

const query = graphql`
  query PastMeetingPaneQuery($timelineEventId: ID!) {
    viewer {
      timelineEvent(id: $timelineEventId) {
        ...PastMeetingPaneBody_timelineEvent
      }
    }
  }
`

const PastMeetingPane = ({queryRef}: Props) => {
  const {viewer} = usePreloadedQuery<PastMeetingPaneQuery>(query, queryRef)
  const {timelineEvent} = viewer
  return timelineEvent ? (
    <PastMeetingPaneBody timelineEvent={timelineEvent} />
  ) : (
    <HistoryPaneNotFound message='That meeting was not found.' />
  )
}

export default PastMeetingPane
