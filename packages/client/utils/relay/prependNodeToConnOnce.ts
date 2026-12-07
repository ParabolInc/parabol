import {ConnectionHandler, type RecordProxy, type RecordSourceSelectorProxy} from 'relay-runtime'
import filterNodesInConn from './filterNodesInConn'

const prependNodeToConnOnce = (
  store: RecordSourceSelectorProxy,
  connection: RecordProxy,
  node: RecordProxy,
  edgeType: string
) => {
  const nodeId = node.getDataID()
  const matchingNodes = filterNodesInConn(connection, (connNode) => connNode.getDataID() === nodeId)
  if (matchingNodes.length > 0) return
  const newEdge = ConnectionHandler.createEdge(store, connection, node, edgeType)
  newEdge.setValue(null, 'cursor')
  ConnectionHandler.insertEdgeBefore(connection, newEdge)
}

export default prependNodeToConnOnce
