import {
  ConnectionHandler,
  commitLocalUpdate,
  Environment,
  Network,
  RecordSource,
  Store
} from 'relay-runtime'
import handleAddNotifications from '../handlers/handleAddNotifications'

const viewerId = 'client:root:viewer'
const olderNotificationId = 'notification1'
const newNotificationId = 'notification2'

const bellConnection = {
  key: 'NotificationDropdown_notifications',
  connectionType: 'NotificationConnection',
  edgeType: 'NotificationEdge'
}
const inboxConnection = {
  key: 'useInboxNotifications_notificationList',
  connectionType: 'NotificationListConnection',
  edgeType: 'NotificationListEdge'
}
type SeededConnection = typeof bellConnection

const createConnectionRecords = ({key, connectionType, edgeType}: SeededConnection) => {
  const connId = ConnectionHandler.getConnectionID(viewerId, key)
  const olderEdgeId = `${connId}:edge:0`
  return {
    storageKey: connId.slice(`${viewerId}:`.length),
    connId,
    records: {
      [connId]: {__id: connId, __typename: connectionType, edges: {__refs: [olderEdgeId]}},
      [olderEdgeId]: {
        __id: olderEdgeId,
        __typename: edgeType,
        cursor: 'older',
        node: {__ref: olderNotificationId}
      }
    }
  }
}

const createEnvironment = (seededConnections: SeededConnection[]) => {
  const connections = seededConnections.map(createConnectionRecords)
  return new Environment({
    network: Network.create(async () => ({data: {}})),
    store: new Store(
      new RecordSource({
        'client:root': {__id: 'client:root', __typename: '__Root', viewer: {__ref: viewerId}},
        [viewerId]: {
          __id: viewerId,
          __typename: 'User',
          ...Object.fromEntries(
            connections.map(({storageKey, connId}) => [storageKey, {__ref: connId}])
          )
        },
        [olderNotificationId]: {
          __id: olderNotificationId,
          __typename: 'NotifyKickedOut',
          id: olderNotificationId,
          status: 'READ'
        },
        [newNotificationId]: {
          __id: newNotificationId,
          __typename: 'NotifyTaskInvolves',
          id: newNotificationId,
          status: 'UNREAD'
        },
        ...Object.assign({}, ...connections.map(({records}) => records))
      })
    )
  })
}

const addNewNotification = (environment: Environment) => {
  commitLocalUpdate(environment, (store) => {
    handleAddNotifications(store.get(newNotificationId)!, store)
  })
}

const readEdges = (environment: Environment, {key}: SeededConnection) => {
  const source = environment.getStore().getSource()
  const connection = source.get(ConnectionHandler.getConnectionID(viewerId, key))
  if (!connection) return null
  return (connection.edges as {__refs: string[]}).__refs.map((edgeId) => source.get(edgeId)!)
}

const readNodeIds = (environment: Environment, seededConnection: SeededConnection) =>
  readEdges(environment, seededConnection)?.map(({node}) => (node as {__ref: string}).__ref)

test("inserts a new notification into the bell's and the Inbox's connections once", () => {
  const environment = createEnvironment([bellConnection, inboxConnection])
  addNewNotification(environment)
  expect(readNodeIds(environment, bellConnection)).toEqual([newNotificationId, olderNotificationId])
  expect(readNodeIds(environment, inboxConnection)).toEqual([
    newNotificationId,
    olderNotificationId
  ])
  const bellEdgesAfterFirstAdd = readEdges(environment, bellConnection)
  const inboxEdgesAfterFirstAdd = readEdges(environment, inboxConnection)
  addNewNotification(environment)
  expect(readEdges(environment, bellConnection)).toEqual(bellEdgesAfterFirstAdd)
  expect(readEdges(environment, inboxConnection)).toEqual(inboxEdgesAfterFirstAdd)
})

test.each([
  {loaded: "the bell's", loadedConnection: bellConnection, missingConnection: inboxConnection},
  {loaded: "the Inbox's", loadedConnection: inboxConnection, missingConnection: bellConnection}
])(
  'inserts into whichever connection is loaded, with only $loaded',
  ({loadedConnection, missingConnection}) => {
    const environment = createEnvironment([loadedConnection])
    expect(() => addNewNotification(environment)).not.toThrow()
    expect(readNodeIds(environment, loadedConnection)).toEqual([
      newNotificationId,
      olderNotificationId
    ])
    expect(readEdges(environment, missingConnection)).toBeNull()
  }
)

test('the Inbox edge is a NotificationListEdge, and both new edges have a null cursor', () => {
  const environment = createEnvironment([bellConnection, inboxConnection])
  addNewNotification(environment)
  expect(readEdges(environment, inboxConnection)![0]).toMatchObject({
    __typename: 'NotificationListEdge',
    cursor: null,
    node: {__ref: newNotificationId}
  })
  expect(readEdges(environment, bellConnection)![0]).toMatchObject({
    __typename: 'NotificationEdge',
    cursor: null,
    node: {__ref: newNotificationId}
  })
})
