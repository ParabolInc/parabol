import type {SupportThreadListRow_thread$key} from '../../../__generated__/SupportThreadListRow_thread.graphql'
import type {HistorySupportThreadRowData} from '../history/HistoryRow'

type SupportThreadHistoryNode = SupportThreadListRow_thread$key & {
  id: string
  lastMessageAt: string
  organization: {id: string; name: string}
}

const toSupportThreadHistoryRow = (
  supportThreadNode: SupportThreadHistoryNode
): HistorySupportThreadRowData => {
  const {id, lastMessageAt, organization} = supportThreadNode
  return {
    kind: 'supportThread',
    id,
    createdAt: lastMessageAt,
    burstCandidate: null,
    burst: null,
    scope: {kind: 'organization', option: {id: organization.id, name: organization.name}},
    supportThreadRef: supportThreadNode
  }
}

export default toSupportThreadHistoryRow
