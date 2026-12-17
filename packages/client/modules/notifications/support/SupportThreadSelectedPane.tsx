import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import supportThreadPaneQuery, {
  type SupportThreadPaneQuery
} from '../../../__generated__/SupportThreadPaneQuery.graphql'
import NotificationPaneNotFound from '../pane/NotificationPaneNotFound'
import SupportThreadPane from './SupportThreadPane'

interface Props {
  queryRef: PreloadedQuery<SupportThreadPaneQuery>
}

const SupportThreadSelectedPane = ({queryRef}: Props) => {
  const {viewer} = usePreloadedQuery<SupportThreadPaneQuery>(supportThreadPaneQuery, queryRef)
  const {id: viewerId, supportThread} = viewer
  return supportThread ? (
    <SupportThreadPane thread={supportThread} viewerId={viewerId} viewer={viewer} />
  ) : (
    <NotificationPaneNotFound message='That conversation was not found.' />
  )
}

export default SupportThreadSelectedPane
