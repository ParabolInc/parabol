import {ConnectionHandler, type RecordProxy, type RecordSourceSelectorProxy} from 'relay-runtime'
import filterNodesInConn from '../../utils/relay/filterNodesInConn'
import getNotificationsConn from '../connections/getNotificationsConn'
import pluralizeHandler from './pluralizeHandler'

const handleAddNotification = (newNode: RecordProxy | null, store: RecordSourceSelectorProxy) => {
  if (!newNode) return
  const viewer = store.getRoot().getLinkedRecord('viewer')
  if (!viewer) return
  const nodeId = newNode.getValue('id')
  for (const {connection, edgeType} of getNotificationsConn(viewer)) {
    const matchingNodes = filterNodesInConn(connection, (node) => node.getValue('id') === nodeId)
    if (matchingNodes.length > 0) continue
    const newEdge = ConnectionHandler.createEdge(store, connection, newNode, edgeType)
    const cursor = edgeType === 'NotificationEdge' ? newNode.getValue('startAt') : null
    newEdge.setValue(cursor, 'cursor')
    ConnectionHandler.insertEdgeBefore(connection, newEdge)
  }
}

const handleAddNotifications = pluralizeHandler(handleAddNotification)
export default handleAddNotifications
