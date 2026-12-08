import {
  ConnectionHandler,
  commitLocalUpdate,
  Environment,
  Network,
  RecordSource,
  Store
} from 'relay-runtime'
import type Atmosphere from '../../Atmosphere'
import {archiveTimelineEventNotificationUpdater} from '../ArchiveTimelineEventMutation'
import handleRemoveTimelineEvent from '../handlers/handleRemoveTimelineEvent'
import getConnectionNodeIds from './getConnectionNodeIds'
import seedHistoryPage, {
  getTeamHistoryConnectionId,
  historyConnectionId,
  seededRetroEvent
} from './seedHistoryPage'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))

const viewerId = 'user1'
const timelineEventId = 'timelineEvent1'
const createdAt = '2026-11-20T10:00:00.000Z'

const createTimelineConnection = (archived: boolean, nodeIds: string[]) => {
  const connId = ConnectionHandler.getConnectionID(viewerId, 'TimelineFeedList_timeline', {
    userIds: null,
    teamIds: null,
    eventTypes: null,
    archived
  })
  const edgeIds = nodeIds.map((nodeId) => `${connId}:edge:${nodeId}`)
  const records = Object.fromEntries([
    [connId, {__id: connId, __typename: 'TimelineEventConnection', edges: {__refs: edgeIds}}],
    ...nodeIds.map((nodeId, idx) => [
      edgeIds[idx],
      {
        __id: edgeIds[idx],
        __typename: 'TimelineEventEdge',
        cursor: createdAt,
        node: {__ref: nodeId}
      }
    ])
  ])
  return {
    connId,
    storageKey: connId.slice(`client:${viewerId}:`.length),
    records
  }
}

const createEnvironment = (timelineEventFields: Record<string, unknown>) => {
  const activeConn = createTimelineConnection(false, [timelineEventId])
  const archivedConn = createTimelineConnection(true, [])
  const environment = new Environment({
    network: Network.create(async () => ({data: {}})),
    store: new Store(
      new RecordSource({
        'client:root': {__id: 'client:root', __typename: '__Root', viewer: {__ref: viewerId}},
        [viewerId]: {
          __id: viewerId,
          __typename: 'User',
          id: viewerId,
          [activeConn.storageKey]: {__ref: activeConn.connId},
          [archivedConn.storageKey]: {__ref: archivedConn.connId}
        },
        [timelineEventId]: {
          __id: timelineEventId,
          __typename: 'TimelineEventCompletedRetroMeeting',
          id: timelineEventId,
          isActive: true,
          ...timelineEventFields
        },
        ...activeConn.records,
        ...archivedConn.records
      })
    )
  })
  return {environment, activeConnId: activeConn.connId, archivedConnId: archivedConn.connId}
}

const readEdges = (environment: Environment, connId: string) => {
  const source = environment.getStore().getSource()
  const edgeIds = (source.get(connId)?.edges as {__refs: string[]}).__refs
  return edgeIds.map((edgeId) => source.get(edgeId))
}

describe('archiveTimelineEventNotificationUpdater', () => {
  const originalWindow = globalThis.window
  beforeEach(() => {
    Object.assign(globalThis, {window: {location: {search: ''}}})
  })
  afterEach(() => {
    Object.assign(globalThis, {window: originalWindow})
  })

  const archiveTimelineEvent = (environment: Environment) => {
    commitLocalUpdate(environment, (store) => {
      const payload = store.create('client:payload1', 'ArchiveTimelineEventPayload')
      payload.setLinkedRecord(store.get(timelineEventId)!, 'timelineEvent')
      archiveTimelineEventNotificationUpdater(payload, {atmosphere: {} as Atmosphere, store})
    })
  }

  it('moves the event from the active list to the archived list as a real edge', () => {
    const {environment, activeConnId, archivedConnId} = createEnvironment({createdAt})
    archiveTimelineEvent(environment)
    expect(readEdges(environment, activeConnId)).toEqual([])
    const archivedEdges = readEdges(environment, archivedConnId)
    expect(archivedEdges).toHaveLength(1)
    expect(archivedEdges[0]).toMatchObject({
      __typename: 'TimelineEventEdge',
      cursor: createdAt,
      node: {__ref: timelineEventId}
    })
  })

  it('leaves the archived list alone when this tab only holds the subscription stub of the event', () => {
    const {environment, activeConnId, archivedConnId} = createEnvironment({})
    archiveTimelineEvent(environment)
    expect(readEdges(environment, activeConnId)).toEqual([])
    expect(readEdges(environment, archivedConnId)).toEqual([])
  })
})

describe('archiving a timeline event and History', () => {
  const originalWindow = globalThis.window
  const teamId = seededRetroEvent.eventTeam.id
  const teamHistoryConnectionId = getTeamHistoryConnectionId(teamId)

  beforeEach(() => {
    Object.assign(globalThis, {window: {location: {search: ''}}})
  })
  afterEach(() => {
    Object.assign(globalThis, {window: originalWindow})
  })

  const createHistoryEnvironment = () => {
    const environment = new Environment({
      network: Network.create(async () => ({data: {}})),
      store: new Store(new RecordSource())
    })
    seedHistoryPage(environment)
    seedHistoryPage(environment, teamId)
    return environment
  }

  const archiveThroughSubscription = (environment: Environment, archivedEventId: string) => {
    commitLocalUpdate(environment, (store) => {
      const payload = store.create('client:payload1', 'ArchiveTimelineEventPayload')
      payload.setLinkedRecord(store.get(archivedEventId)!, 'timelineEvent')
      archiveTimelineEventNotificationUpdater(payload, {atmosphere: {} as Atmosphere, store})
    })
  }

  it("archiving a meeting takes it out of History and its team's History", () => {
    const environment = createHistoryEnvironment()
    expect(environment.getStore().getSource().get(seededRetroEvent.id)).not.toHaveProperty('teamId')
    expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([seededRetroEvent.id])
    expect(getConnectionNodeIds(environment, teamHistoryConnectionId)).toEqual([
      seededRetroEvent.id
    ])
    commitLocalUpdate(environment, (store) => {
      handleRemoveTimelineEvent(seededRetroEvent.id, store)
    })
    expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([])
    expect(getConnectionNodeIds(environment, teamHistoryConnectionId)).toEqual([])
  })

  it("the subscription's archive does the same", () => {
    const environment = createHistoryEnvironment()
    archiveThroughSubscription(environment, seededRetroEvent.id)
    expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([])
    expect(getConnectionNodeIds(environment, teamHistoryConnectionId)).toEqual([])
  })

  it("finds the team through the event's teamId when it has no linked team", () => {
    const environment = createHistoryEnvironment()
    commitLocalUpdate(environment, (store) => {
      const retroEvent = store.get(seededRetroEvent.id)!
      retroEvent.setValue(null, 'team')
      retroEvent.setValue(teamId, 'teamId')
      handleRemoveTimelineEvent(seededRetroEvent.id, store)
    })
    expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([])
    expect(getConnectionNodeIds(environment, teamHistoryConnectionId)).toEqual([])
  })

  it('an event History never loaded changes nothing', () => {
    const environment = createHistoryEnvironment()
    const unloadedEventId = 'event-unloaded'
    commitLocalUpdate(environment, (store) => {
      const unloadedEvent = store.create(unloadedEventId, 'TimelineEventCompletedRetroMeeting')
      unloadedEvent.setValue(unloadedEventId, 'id')
    })
    archiveThroughSubscription(environment, unloadedEventId)
    commitLocalUpdate(environment, (store) => {
      handleRemoveTimelineEvent('event-never-in-the-store', store)
    })
    expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([seededRetroEvent.id])
    expect(getConnectionNodeIds(environment, teamHistoryConnectionId)).toEqual([
      seededRetroEvent.id
    ])
  })
})
