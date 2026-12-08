import '../../tiptap/extensions/__tests__/installHappyDom'
import {
  ConnectionHandler,
  commitLocalUpdate,
  createOperationDescriptor,
  Environment,
  getRelayHandleKey,
  Network,
  RecordSource,
  Store
} from 'relay-runtime'
import NotificationSubscription from '../../__generated__/NotificationSubscription.graphql'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import handleAddNotifications from '../handlers/handleAddNotifications'
import getConnectionNodeIds from './getConnectionNodeIds'
import listFragmentsMissingData from './listFragmentsMissingData'
import recordErrorsBesidesUnsentSubscriptionFields from './recordErrorsBesidesUnsentSubscriptionFields'
import seedHistoryPage, {
  getTeamHistoryConnectionId,
  historyConnectionId,
  historyViewerId,
  lookUpHistoryPage,
  lookUpTeamHistoryPage,
  makeSeededRetroEvent,
  readHistoryEdge,
  seededRetroEvent
} from './seedHistoryPage'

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

const removalFromTeam1 = {
  __typename: 'NotifyKickedOut',
  __isNotification: 'NotifyKickedOut',
  id: 'notification-removal',
  type: 'KICKED_OUT',
  status: 'UNREAD',
  createdAt: '2026-12-07T09:00:00.000Z',
  evictor: {id: 'user2', preferredName: 'Dana Lee', picture: ''},
  organization: {id: 'org1', name: 'Acme'},
  team: {id: 't1', name: 'C Team'}
}
const mentionInTeam2Meeting = {
  __typename: 'NotifyResponseMentioned',
  __isNotification: 'NotifyResponseMentioned',
  id: 'notification-mention',
  type: 'RESPONSE_MENTIONED',
  status: 'UNREAD',
  createdAt: '2026-12-07T08:00:00.000Z',
  response: {id: 'response1', user: {id: 'user3', preferredName: 'Lee Park', picture: ''}},
  meeting: {
    __typename: 'TeamPromptMeeting',
    id: 'meeting-team2',
    name: 'Daily Standup',
    team: {id: 't2', name: 'Platform'}
  }
}

const promotionInOrg1 = {
  __typename: 'NotifyPromoteToOrgLeader',
  __isNotification: 'NotifyPromoteToOrgLeader',
  id: 'notification-promotion',
  type: 'PROMOTE_TO_BILLING_LEADER',
  status: 'UNREAD',
  createdAt: '2026-12-07T07:00:00.000Z',
  organization: {id: 'org1', name: 'Acme', picture: null}
}

const createHistoryEnvironment = (seededHistory?: Parameters<typeof seedHistoryPage>[2]) => {
  const environment = new Environment({
    network: Network.create(async () => ({data: {}})),
    store: new Store(new RecordSource())
  })
  seedHistoryPage(environment, null, seededHistory)
  return environment
}

const deliverNotification = (environment: Environment, notification: {id: string}) => {
  environment.commitPayload(createOperationDescriptor(NotificationSubscription, {}), {
    notificationSubscription: {
      fieldName: 'AddedNotification',
      AddedNotification: {
        addedNotification: notification,
        user: {id: historyViewerId, unreadNotificationCount: 1}
      }
    }
  })
  commitLocalUpdate(environment, (store) => {
    handleAddNotifications(store.get(notification.id)!, store)
  })
}

const readInsertedNotificationRow = (environment: Environment) => {
  const {isMissingData, historyNodes} = lookUpHistoryPage(environment)
  const [insertedNode] = historyNodes
  return {
    isMissingData,
    fragmentsMissingData: listFragmentsMissingData(environment, historyNodes),
    insertedRow: insertedNode && {
      id: insertedNode.id,
      type: insertedNode.type,
      status: insertedNode.status
    }
  }
}

const historySearches = [
  {about: 'nothing in the URL', search: ''},
  {about: 'History filtered to team t2', search: '?about=team&teamId=t2'}
]

describe('History', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/')
    jest.restoreAllMocks()
  })

  afterAll(async () => {
    await happyWindow.happyDOM.close()
  })

  test.each(historySearches)(
    'a removal from team t1 lands first in History, once, even when delivered twice, with $about',
    ({search}) => {
      window.history.replaceState(null, '', `/notifications/history${search}`)
      const otherErrors = recordErrorsBesidesUnsentSubscriptionFields()
      const environment = createHistoryEnvironment()
      deliverNotification(environment, removalFromTeam1)
      deliverNotification(environment, removalFromTeam1)
      expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([
        removalFromTeam1.id,
        seededRetroEvent.id
      ])
      expect(readHistoryEdge(environment, removalFromTeam1.id)).toEqual({
        typename: 'HistoryEdge',
        cursor: null
      })
      expect(readInsertedNotificationRow(environment)).toEqual({
        isMissingData: false,
        fragmentsMissingData: [],
        insertedRow: {id: removalFromTeam1.id, type: 'KICKED_OUT', status: 'UNREAD'}
      })
      expect(otherErrors).toEqual([])
    }
  )

  test.each(historySearches)(
    'a mention in a team t2 meeting lands first in History, with $about',
    ({search}) => {
      window.history.replaceState(null, '', `/notifications/history${search}`)
      const otherErrors = recordErrorsBesidesUnsentSubscriptionFields()
      const environment = createHistoryEnvironment()
      deliverNotification(environment, mentionInTeam2Meeting)
      expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([
        mentionInTeam2Meeting.id,
        seededRetroEvent.id
      ])
      expect(readInsertedNotificationRow(environment)).toEqual({
        isMissingData: false,
        fragmentsMissingData: [],
        insertedRow: {id: mentionInTeam2Meeting.id, type: 'RESPONSE_MENTIONED', status: 'UNREAD'}
      })
      expect(otherErrors).toEqual([])
    }
  )

  const createTeamHistoryEnvironment = (teamIds: string[]) => {
    const environment = createHistoryEnvironment()
    for (const teamId of teamIds) seedHistoryPage(environment, teamId)
    return environment
  }

  const readTeamNodeIds = (environment: Environment, teamId: string) =>
    getConnectionNodeIds(environment, getTeamHistoryConnectionId(teamId))

  test.each(historySearches)(
    'a removal from team t1 lands first in All and in t1, once, even when delivered twice, with $about',
    ({search}) => {
      window.history.replaceState(null, '', `/notifications/history${search}`)
      const otherErrors = recordErrorsBesidesUnsentSubscriptionFields()
      const environment = createTeamHistoryEnvironment(['t1', 't2'])
      deliverNotification(environment, removalFromTeam1)
      deliverNotification(environment, removalFromTeam1)
      expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([
        removalFromTeam1.id,
        seededRetroEvent.id
      ])
      expect(readTeamNodeIds(environment, 't1')).toEqual([removalFromTeam1.id, seededRetroEvent.id])
      expect(readTeamNodeIds(environment, 't2')).toEqual([seededRetroEvent.id])
      const {isMissingData, historyNodes} = lookUpTeamHistoryPage(environment, 't1')
      expect(isMissingData).toBe(false)
      expect(listFragmentsMissingData(environment, historyNodes)).toEqual([])
      expect(otherErrors).toEqual([])
    }
  )

  test.each(historySearches)(
    'a mention in a team t2 meeting lands in All and t2 through its meeting, never in t1, with $about',
    ({search}) => {
      window.history.replaceState(null, '', `/notifications/history${search}`)
      const otherErrors = recordErrorsBesidesUnsentSubscriptionFields()
      const environment = createTeamHistoryEnvironment(['t1', 't2'])
      deliverNotification(environment, mentionInTeam2Meeting)
      expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([
        mentionInTeam2Meeting.id,
        seededRetroEvent.id
      ])
      expect(readTeamNodeIds(environment, 't2')).toEqual([
        mentionInTeam2Meeting.id,
        seededRetroEvent.id
      ])
      expect(readTeamNodeIds(environment, 't1')).toEqual([seededRetroEvent.id])
      expect(otherErrors).toEqual([])
    }
  )

  test('a mention in a team t2 meeting lands in All only while only t1 is loaded', () => {
    const otherErrors = recordErrorsBesidesUnsentSubscriptionFields()
    const environment = createTeamHistoryEnvironment(['t1'])
    deliverNotification(environment, mentionInTeam2Meeting)
    expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([
      mentionInTeam2Meeting.id,
      seededRetroEvent.id
    ])
    expect(readTeamNodeIds(environment, 't1')).toEqual([seededRetroEvent.id])
    expect(otherErrors).toEqual([])
  })

  test.each(historySearches)(
    'a notification about no team lands in All only, with $about',
    ({search}) => {
      window.history.replaceState(null, '', `/notifications/history${search}`)
      const otherErrors = recordErrorsBesidesUnsentSubscriptionFields()
      const environment = createTeamHistoryEnvironment(['t1', 't2'])
      deliverNotification(environment, promotionInOrg1)
      expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([
        promotionInOrg1.id,
        seededRetroEvent.id
      ])
      expect(readTeamNodeIds(environment, 't1')).toEqual([seededRetroEvent.id])
      expect(readTeamNodeIds(environment, 't2')).toEqual([seededRetroEvent.id])
      expect(otherErrors).toEqual([])
    }
  )

  describe('in date order', () => {
    const newestRetroEvent = makeSeededRetroEvent('newest', '2026-12-05T10:00:00.000Z')
    const middleRetroEvent = makeSeededRetroEvent('middle', '2026-12-03T10:00:00.000Z')
    const loadedRows = [newestRetroEvent, middleRetroEvent, seededRetroEvent]
    const loadedRowIds = loadedRows.map(({id}) => id)
    const makeRemovalCreatedAt = (idSuffix: string, createdAt: string | null) => ({
      ...removalFromTeam1,
      id: `notification-removal-${idSuffix}`,
      createdAt
    })
    const removalBetweenMiddleAndOldest = makeRemovalCreatedAt(
      'between',
      '2026-12-02T10:00:00.000Z'
    )
    const removalNewerThanLoaded = makeRemovalCreatedAt('newer', '2026-12-06T10:00:00.000Z')
    const removalOlderThanLoaded = makeRemovalCreatedAt('older', '2026-11-30T10:00:00.000Z')
    const removalWithoutCreatedAt = makeRemovalCreatedAt('undated', null)

    const createPagedHistoryEnvironment = (hasNextPage: boolean) =>
      createHistoryEnvironment({rows: loadedRows, hasNextPage})

    test.each([{hasNextPage: true}, {hasNextPage: false}])(
      'a notification created between the second and third loaded rows lands third, once, even when delivered twice, with hasNextPage $hasNextPage',
      ({hasNextPage}) => {
        const otherErrors = recordErrorsBesidesUnsentSubscriptionFields()
        const environment = createPagedHistoryEnvironment(hasNextPage)
        const expectedNodeIds = [
          newestRetroEvent.id,
          middleRetroEvent.id,
          removalBetweenMiddleAndOldest.id,
          seededRetroEvent.id
        ]
        deliverNotification(environment, removalBetweenMiddleAndOldest)
        expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual(expectedNodeIds)
        expect(readHistoryEdge(environment, removalBetweenMiddleAndOldest.id)).toEqual({
          typename: 'HistoryEdge',
          cursor: null
        })
        deliverNotification(environment, removalBetweenMiddleAndOldest)
        expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual(expectedNodeIds)
        expect(otherErrors).toEqual([])
      }
    )

    test('a notification newer than every loaded row lands first', () => {
      const otherErrors = recordErrorsBesidesUnsentSubscriptionFields()
      const environment = createPagedHistoryEnvironment(true)
      deliverNotification(environment, removalNewerThanLoaded)
      expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([
        removalNewerThanLoaded.id,
        ...loadedRowIds
      ])
      expect(otherErrors).toEqual([])
    })

    test.each([
      {hasNextPage: true, expectedNodeIds: loadedRowIds},
      {hasNextPage: false, expectedNodeIds: [...loadedRowIds, removalOlderThanLoaded.id]}
    ])(
      'a notification older than every loaded row is skipped while hasNextPage is true and appended when it is false, with hasNextPage $hasNextPage',
      ({hasNextPage, expectedNodeIds}) => {
        const otherErrors = recordErrorsBesidesUnsentSubscriptionFields()
        const environment = createPagedHistoryEnvironment(hasNextPage)
        deliverNotification(environment, removalOlderThanLoaded)
        deliverNotification(environment, removalOlderThanLoaded)
        expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual(expectedNodeIds)
        expect(otherErrors).toEqual([])
      }
    )

    test('a notification with no createdAt lands first, as before, even with a next page', () => {
      const otherErrors = recordErrorsBesidesUnsentSubscriptionFields()
      const environment = createPagedHistoryEnvironment(true)
      deliverNotification(environment, removalWithoutCreatedAt)
      expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([
        removalWithoutCreatedAt.id,
        ...loadedRowIds
      ])
      expect(otherErrors).toEqual([])
    })

    test('each History connection decides on its own next page', () => {
      const otherErrors = recordErrorsBesidesUnsentSubscriptionFields()
      const environment = createPagedHistoryEnvironment(true)
      seedHistoryPage(environment, 't1', {rows: loadedRows, hasNextPage: false})
      deliverNotification(environment, removalOlderThanLoaded)
      expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual(loadedRowIds)
      expect(getConnectionNodeIds(environment, getTeamHistoryConnectionId('t1'))).toEqual([
        ...loadedRowIds,
        removalOlderThanLoaded.id
      ])
      expect(otherErrors).toEqual([])
    })

    test("a notification older than every loaded row still lands first in the bell's and the Inbox's connections", () => {
      const otherErrors = recordErrorsBesidesUnsentSubscriptionFields()
      const environment = createPagedHistoryEnvironment(true)
      const bellAndInboxConnections = [bellConnection, inboxConnection]
      commitLocalUpdate(environment, (store) => {
        const viewer = store.get(historyViewerId)!
        const olderNotification = store.create('notification-older-in-bell', 'NotifyKickedOut')
        for (const {key, connectionType, edgeType} of bellAndInboxConnections) {
          const connection = store.create(
            ConnectionHandler.getConnectionID(historyViewerId, key),
            connectionType
          )
          const olderEdge = ConnectionHandler.createEdge(
            store,
            connection,
            olderNotification,
            edgeType
          )
          connection.setLinkedRecords([olderEdge], 'edges')
          viewer.setLinkedRecord(connection, getRelayHandleKey('connection', key, null))
        }
      })
      deliverNotification(environment, removalOlderThanLoaded)
      for (const {key} of bellAndInboxConnections) {
        expect(
          getConnectionNodeIds(environment, ConnectionHandler.getConnectionID(historyViewerId, key))
        ).toEqual([removalOlderThanLoaded.id, 'notification-older-in-bell'])
      }
      expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual(loadedRowIds)
      expect(otherErrors).toEqual([])
    })
  })
})
