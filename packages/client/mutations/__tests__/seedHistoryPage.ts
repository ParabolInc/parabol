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

export const makeSeededRetroEvent = (idSuffix: string, createdAt: string) => ({
  ...seededRetroEvent,
  id: `event-retro-${idSuffix}`,
  createdAt,
  meeting: {...seededRetroEvent.meeting, id: `meeting-retro-${idSuffix}`}
})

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

const getTeamHistoryPageVariables = (teamId: string) => ({first: 50, scope: {teamIds: [teamId]}})

export const getTeamHistoryConnectionId = (teamId: string) =>
  ConnectionHandler.getConnectionID(historyViewerId, 'HistoryList_history', {
    scope: getTeamHistoryPageVariables(teamId).scope
  })

export const lookUpTeamHistoryPage = (environment: Environment, teamId: string) => {
  const teamPageOperation = createOperationDescriptor(
    HistoryRouteQuery,
    getTeamHistoryPageVariables(teamId)
  )
  const {data, isMissingData} = environment.lookup(
    createReaderSelector(
      historyRowsQueryFragment,
      ROOT_ID,
      teamPageOperation.request.variables,
      teamPageOperation.request
    )
  )
  const {edges} = (data as useHistoryRows_query$data).viewer.history
  return {isMissingData, historyNodes: edges.map(({node}) => node)}
}

export interface SeededHistory {
  rows: readonly {id: string}[]
  hasNextPage: boolean
}

const seedHistoryPage = (
  environment: Environment,
  teamId: string | null = null,
  {rows, hasNextPage}: SeededHistory = {rows: [seededRetroEvent], hasNextPage: false}
) =>
  environment.commitPayload(
    teamId
      ? createOperationDescriptor(HistoryRouteQuery, getTeamHistoryPageVariables(teamId))
      : historyPageOperation,
    {
      viewer: {
        id: historyViewerId,
        organizations: [
          {
            id: 'org1',
            name: 'Acme',
            isNotificationsEnabled: true,
            isSupportRolloutEnabled: false
          }
        ],
        unreadNotificationCount: 0,
        historyTeams: [],
        supportThreads: [],
        historyPages: [],
        teams: [{id: 't1'}, {id: 't2'}],
        history: {
          edges: rows.map((row, rowIndex) => ({cursor: `cursor${rowIndex + 1}`, node: row})),
          pageInfo: {hasNextPage, endCursor: `cursor${rows.length}`}
        }
      }
    }
  )

export default seedHistoryPage
