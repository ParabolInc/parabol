import type {RecordProxy, RecordSourceSelectorProxy} from 'relay-runtime'
import prependNodeToConnOnce from '../../utils/relay/prependNodeToConnOnce'
import getHistoryConns from '../connections/getHistoryConns'

const historyItemKindKeys = ['__isNotification', '__isTimelineEvent'] as const
type HistoryItemKindKey = (typeof historyItemKindKeys)[number]

const relayTypeRecordIdPrefix = 'client:__type:'

const recordHistoryItemKind = (
  historyItem: RecordProxy,
  kindKey: HistoryItemKindKey,
  store: RecordSourceSelectorProxy
) => {
  // Relay records abstract-type refinements on this type record. History reads `... on Notification` and `... on TimelineEvent`, so a typename it hasn't loaded needs both set.
  const typeRecordId = `${relayTypeRecordIdPrefix}${historyItem.getType()}`
  const typeRecord = store.get(typeRecordId) ?? store.create(typeRecordId, '__TypeSchema')
  for (const historyItemKindKey of historyItemKindKeys) {
    typeRecord.setValue(historyItemKindKey === kindKey, historyItemKindKey)
  }
}

const handleAddHistoryItem = (
  historyItem: RecordProxy,
  kindKey: HistoryItemKindKey,
  teamId: string | null,
  store: RecordSourceSelectorProxy
) => {
  const viewer = store.getRoot().getLinkedRecord('viewer')
  if (!viewer) return
  const historyConnections = getHistoryConns(viewer, teamId)
  if (historyConnections.length === 0) return
  recordHistoryItemKind(historyItem, kindKey, store)
  for (const historyConnection of historyConnections) {
    prependNodeToConnOnce(store, historyConnection, historyItem, 'HistoryEdge')
  }
}

export default handleAddHistoryItem
