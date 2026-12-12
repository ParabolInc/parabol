import type {ConcreteRequest, Variables} from 'relay-runtime'
import notificationDetailPaneQuery from '../../../__generated__/NotificationDetailPaneQuery.graphql'
import pastMeetingPaneQuery from '../../../__generated__/PastMeetingPaneQuery.graphql'
import supportThreadPaneQuery from '../../../__generated__/SupportThreadPaneQuery.graphql'
import whatsNewPaneQuery from '../../../__generated__/WhatsNewPaneQuery.graphql'
import type {SelectedHistoryItem} from '../history/getSelectedHistoryItem'

export type PaneTarget = SelectedHistoryItem

const getPaneQuery = ({kind, id}: PaneTarget): {query: ConcreteRequest; variables: Variables} => {
  switch (kind) {
    case 'notification':
      return {query: notificationDetailPaneQuery, variables: {notificationId: id}}
    case 'meeting':
      return {query: pastMeetingPaneQuery, variables: {timelineEventId: id}}
    case 'supportThread':
      return {query: supportThreadPaneQuery, variables: {threadId: id}}
    case 'whatsNew':
      return {query: whatsNewPaneQuery, variables: {}}
  }
}

export default getPaneQuery
