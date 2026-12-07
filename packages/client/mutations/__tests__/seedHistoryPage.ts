import {
  ConnectionHandler,
  createOperationDescriptor,
  createReaderSelector,
  type Environment,
  ROOT_ID
} from 'relay-runtime'
import HistoryRouteQuery from '../../__generated__/HistoryRouteQuery.graphql'
import type {useHistoryRows_query$data} from '../../__generated__/useHistoryRows_query.graphql'
import historyRowsQueryFragment from '../../__generated__/useHistoryRows_query.graphql'

export const historyViewerId = 'user1'
export const historyPageVariables = {first: 50}
export const historyPageOperation = createOperationDescriptor(
  HistoryRouteQuery,
  historyPageVariables
)
export const historyConnectionId = ConnectionHandler.getConnectionID(
  historyViewerId,
  'HistoryList_history'
)

export const seededRetroEvent = {
  __typename: 'TimelineEventCompletedRetroMeeting',
  __isTimelineEvent: 'TimelineEventCompletedRetroMeeting',
  id: 'event-retro',
  createdAt: '2026-12-01T10:00:00.000Z',
  type: 'retroComplete',
  isActive: true,
  eventTeam: {id: 't1', name: 'C Team'},
  team: {id: 't1', name: 'C Team'},
  meeting: {
    id: 'meeting-retro',
    name: 'Sprint 42 Retro',
    meetingType: 'retrospective',
    commentCount: 2,
    reflectionCount: 12,
    taskCount: 3,
    topicCount: 4,
    locked: false,
    organization: {id: 'org1', viewerOrganizationUser: {id: 'orgUser1'}},
    summaryPageId: null
  }
}

export const lookUpHistoryPage = (environment: Environment) => {
  const {data, isMissingData} = environment.lookup(
    createReaderSelector(
      historyRowsQueryFragment,
      ROOT_ID,
      historyPageOperation.request.variables,
      historyPageOperation.request
    )
  )
  const {edges} = (data as useHistoryRows_query$data).viewer.history
  return {isMissingData, historyNodes: edges.map(({node}) => node)}
}

export const readHistoryEdge = (environment: Environment, nodeId: string) => {
  const source = environment.getStore().getSource()
  const edgeIds = (source.get(historyConnectionId)?.edges as {__refs: string[]}).__refs
  const edge = edgeIds
    .map((edgeId) => source.get(edgeId)!)
    .find(({node}) => (node as {__ref: string}).__ref === nodeId)
  return edge && {typename: edge.__typename, cursor: edge.cursor}
}

const seedHistoryPage = (environment: Environment) =>
  environment.commitPayload(historyPageOperation, {
    viewer: {
      id: historyViewerId,
      organizations: [{id: 'org1', isNotificationsEnabled: true}],
      unreadNotificationCount: 0,
      teams: [{id: 't1'}, {id: 't2'}],
      history: {
        edges: [{cursor: 'cursor1', node: seededRetroEvent}],
        pageInfo: {hasNextPage: false, endCursor: 'cursor1'}
      }
    }
  })

export default seedHistoryPage
