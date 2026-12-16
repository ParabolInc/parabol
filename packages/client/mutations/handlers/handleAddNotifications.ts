import type {RecordProxy, RecordSourceSelectorProxy} from 'relay-runtime'
import prependNodeToConnOnce from '../../utils/relay/prependNodeToConnOnce'
import getNotificationsConn from '../connections/getNotificationsConn'
import getNotificationRecordTeamId from './getNotificationRecordTeamId'
import handleAddHistoryItem from './handleAddHistoryItem'
import pluralizeHandler from './pluralizeHandler'

const handleAddNotification = (newNode: RecordProxy | null, store: RecordSourceSelectorProxy) => {
  if (!newNode) return
  const viewer = store.getRoot().getLinkedRecord('viewer')
  if (!viewer) return
  for (const {connection, edgeType} of getNotificationsConn(viewer)) {
    prependNodeToConnOnce(store, connection, newNode, edgeType)
  }
  handleAddHistoryItem(newNode, '__isNotification', getNotificationRecordTeamId(newNode), store)
}

const handleAddNotifications = pluralizeHandler(handleAddNotification)
export default handleAddNotifications
