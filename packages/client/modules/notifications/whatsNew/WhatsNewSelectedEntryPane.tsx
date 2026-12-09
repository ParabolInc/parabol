import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import whatsNewPaneQuery, {
  type WhatsNewPaneQuery
} from '../../../__generated__/WhatsNewPaneQuery.graphql'
import NotificationPaneNotFound from '../pane/NotificationPaneNotFound'
import WhatsNewPane from './WhatsNewPane'

interface Props {
  queryRef: PreloadedQuery<WhatsNewPaneQuery>
  whatsNewEntryId: string
}

const WhatsNewSelectedEntryPane = ({queryRef, whatsNewEntryId}: Props) => {
  const {viewer} = usePreloadedQuery<WhatsNewPaneQuery>(whatsNewPaneQuery, queryRef)
  const selectedEntry = viewer.whatsNew.find(({id}) => id === whatsNewEntryId)
  return selectedEntry ? (
    <WhatsNewPane whatsNewEntry={selectedEntry} />
  ) : (
    <NotificationPaneNotFound message='That update isn’t available anymore.' />
  )
}

export default WhatsNewSelectedEntryPane
