import {ConnectionHandler, type RecordProxy, type RecordSourceSelectorProxy} from 'relay-runtime'
import filterNodesInConn from '../../utils/relay/filterNodesInConn'
import sortByISO8601Date from '../../utils/sortByISO8601Date'

const getNodeCreatedAt = (node: RecordProxy | null | undefined) => {
  const createdAt = node?.getValue('createdAt')
  return typeof createdAt === 'string' ? createdAt : null
}

const getInsertIndex = (
  connection: RecordProxy,
  edges: readonly (RecordProxy | null | undefined)[],
  createdAt: string | null
) => {
  if (createdAt === null) return 0
  const firstOlderEdgeIndex = edges.findIndex((edge) => {
    const edgeCreatedAt = getNodeCreatedAt(edge?.getLinkedRecord('node'))
    return edgeCreatedAt !== null && sortByISO8601Date(edgeCreatedAt, createdAt) < 0
  })
  if (firstOlderEdgeIndex !== -1) return firstOlderEdgeIndex
  const hasNextPage = connection.getLinkedRecord('pageInfo')?.getValue('hasNextPage') === true
  return hasNextPage ? null : edges.length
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
  const insertIndex = getInsertIndex(connection, edges, getNodeCreatedAt(node))
  if (insertIndex === null) return
  const newEdge = ConnectionHandler.createEdge(store, connection, node, 'HistoryEdge')
  newEdge.setValue(null, 'cursor')
  connection.setLinkedRecords(
    [...edges.slice(0, insertIndex), newEdge, ...edges.slice(insertIndex)],
    'edges'
  )
}

export default insertHistoryEdgeByDate
