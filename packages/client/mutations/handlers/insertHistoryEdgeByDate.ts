import {ConnectionHandler, type RecordProxy, type RecordSourceSelectorProxy} from 'relay-runtime'
import {getDescendingIdx} from '../../utils/relay/addNodeToArray'
import filterNodesInConn from '../../utils/relay/filterNodesInConn'

const getNodeCreatedAt = (node: RecordProxy) => {
  const createdAt = node.getValue('createdAt')
  return typeof createdAt === 'string' ? createdAt : null
}

const insertHistoryEdgeByDate = (
  store: RecordSourceSelectorProxy,
  connection: RecordProxy,
  node: RecordProxy
) => {
  const nodeId = node.getDataID()
  const matchingNodes = filterNodesInConn(connection, (connNode) => connNode.getDataID() === nodeId)
  if (matchingNodes.length > 0) return
  const edges = connection.getLinkedRecords('edges') ?? []
  const edgeNodes = edges.map((edge) => edge?.getLinkedRecord('node') ?? null)
  const createdAt = getNodeCreatedAt(node)
  const insertIndex = createdAt === null ? 0 : getDescendingIdx(createdAt, edgeNodes, 'createdAt')
  const isOlderThanEveryLoadedRow = createdAt !== null && insertIndex === edges.length
  const hasNextPage = connection.getLinkedRecord('pageInfo')?.getValue('hasNextPage') === true
  if (isOlderThanEveryLoadedRow && hasNextPage) return
  const newEdge = ConnectionHandler.createEdge(store, connection, node, 'HistoryEdge')
  newEdge.setValue(null, 'cursor')
  connection.setLinkedRecords(
    [...edges.slice(0, insertIndex), newEdge, ...edges.slice(insertIndex)],
    'edges'
  )
}

export default insertHistoryEdgeByDate
