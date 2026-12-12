import {
  commitLocalUpdate,
  createOperationDescriptor,
  Environment,
  Network,
  RecordSource,
  Store
} from 'relay-runtime'
import HistoryRouteQuery from '../../__generated__/HistoryRouteQuery.graphql'
import {getHistoryScopeVariables} from '../../modules/notifications/history/historyQueryVariables'
import getHistoryConns from '../connections/getHistoryConns'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))

const seedHistoryForUrl = (environment: Environment, search: Record<string, unknown>) =>
  environment.commitPayload(
    createOperationDescriptor(HistoryRouteQuery, {first: 50, ...getHistoryScopeVariables(search)}),
    {
      viewer: {
        id: 'user1',
        organizations: [],
        unreadNotificationCount: 0,
        historyTeams: [],
        supportThreads: [],
        historyPages: [],
        teams: [],
        history: {edges: [], pageInfo: {hasNextPage: false, endCursor: null}}
      }
    }
  )

const findLiveConnectionCount = (environment: Environment, teamId: string) => {
  let connectionCount = 0
  commitLocalUpdate(environment, (store) => {
    const viewer = store.getRoot().getLinkedRecord('viewer')!
    connectionCount = getHistoryConns(viewer, teamId).length
  })
  return connectionCount
}

const createEnvironment = () =>
  new Environment({
    network: Network.create(async () => ({data: {}})),
    store: new Store(new RecordSource())
  })

test('the default views keep the connections the live updaters write to', () => {
  const environment = createEnvironment()
  seedHistoryForUrl(environment, {})
  expect(findLiveConnectionCount(environment, 't1')).toBe(1)
  seedHistoryForUrl(environment, {about: 'team', teamId: 't1'})
  expect(findLiveConnectionCount(environment, 't1')).toBe(2)
})

test('a team view with the default show shares the default view’s connection', () => {
  const environment = createEnvironment()
  seedHistoryForUrl(environment, {
    about: 'team',
    teamId: 't1',
    show: 'retrospective,action,poker,teamPrompt,teamHealth,notifications'
  })
  expect(findLiveConnectionCount(environment, 't1')).toBe(1)
})

test.each([
  {name: 'a team’s picked kinds', search: {about: 'team', teamId: 't1', show: 'poker'}},
  {
    name: 'a team’s Notifications alone',
    search: {about: 'team', teamId: 't1', show: 'notifications'}
  },
  {
    name: 'an organization’s Meetings',
    search: {about: 'organization', orgId: 'o1', show: 'meetings'}
  }
])('$name gets a connection of its own that the live updaters do not find', ({search}) => {
  const environment = createEnvironment()
  seedHistoryForUrl(environment, search)
  expect(findLiveConnectionCount(environment, 't1')).toBe(0)
})
