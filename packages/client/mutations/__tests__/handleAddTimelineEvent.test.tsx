import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  ConnectionHandler,
  commitLocalUpdate,
  createOperationDescriptor,
  Environment,
  fetchQuery,
  Network,
  RecordSource,
  Store
} from 'relay-runtime'
import EndTeamPromptMutation from '../../__generated__/EndTeamPromptMutation.graphql'
import HistoryRouteQuery, {
  type HistoryRouteQuery as HistoryRouteQueryTypes
} from '../../__generated__/HistoryRouteQuery.graphql'
import TimelineFeedListPaginationQuery from '../../__generated__/TimelineFeedListPaginationQuery.graphql'
import type {useHistoryRows_query$key} from '../../__generated__/useHistoryRows_query.graphql'
import useHistoryRows from '../../modules/notifications/history/useHistoryRows'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import handleAddTimelineEvent from '../handlers/handleAddTimelineEvent'
import getConnectionNodeIds from './getConnectionNodeIds'
import listFragmentsMissingData from './listFragmentsMissingData'
import seedHistoryPage, {
  historyConnectionId,
  historyPageVariables,
  historyViewerId,
  lookUpHistoryPage,
  seededRetroEvent
} from './seedHistoryPage'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (fragmentSource: TemplateStringsArray) => {
    const [, fragmentName] = fragmentSource[0]!.match(/fragment (\w+) on/)!
    return jest.requireActual(`../../__generated__/${fragmentName}.graphql`).default
  }
}))

const standupMeeting = {
  id: 'meeting-standup',
  name: 'Daily Standup',
  meetingType: 'teamPrompt',
  endedAt: '2026-12-07T10:00:00.000Z',
  responseCount: 4,
  commentCount: 2,
  taskCount: 1,
  locked: false,
  organization: {id: 'org1', viewerOrganizationUser: {id: 'orgUser1'}},
  summaryPageId: null
}
const standupEvent = {
  __typename: 'TimelineEventTeamPromptComplete',
  __isTimelineEvent: 'TimelineEventTeamPromptComplete',
  id: 'event-standup',
  createdAt: '2026-12-07T10:00:00.000Z',
  type: 'TEAM_PROMPT_COMPLETE',
  isActive: true,
  teamId: 't1',
  team: {id: 't1', name: 'C Team'},
  eventTeam: {id: 't1', name: 'C Team'},
  meeting: standupMeeting
}

const meTimelineVariables = {first: 10, teamIds: null, eventTypes: null, archived: false}

const seedMeTimeline = (environment: Environment) =>
  environment.commitPayload(
    createOperationDescriptor(TimelineFeedListPaginationQuery, meTimelineVariables),
    {
      viewer: {
        id: historyViewerId,
        timeline: {edges: [], pageInfo: {hasNextPage: false, endCursor: null}}
      }
    }
  )

const createEnvironment = () => {
  const environment = new Environment({
    network: Network.create(async () => ({data: {}})),
    store: new Store(new RecordSource())
  })
  seedHistoryPage(environment)
  seedMeTimeline(environment)
  return environment
}

const endStandup = (environment: Environment) => {
  environment.commitPayload(
    createOperationDescriptor(EndTeamPromptMutation, {meetingId: standupMeeting.id}),
    {
      endTeamPrompt: {
        meeting: {
          ...standupMeeting,
          teamId: 't1',
          facilitatorUserId: historyViewerId,
          scheduledEndTime: null,
          meetingSeries: null,
          prevMeeting: null,
          nextMeeting: null,
          responses: [],
          organization: {...standupMeeting.organization, useAI: false},
          team: {id: 't1', name: 'C Team', teamMembers: []},
          template: null,
          prompts: [],
          viewerMeetingMember: null,
          phases: []
        },
        team: {id: 't1', agendaItems: []},
        timelineEvent: standupEvent
      }
    }
  )
  commitLocalUpdate(environment, (store) => {
    handleAddTimelineEvent(store.get(standupMeeting.id)!, store.get(standupEvent.id)!, store)
  })
}

const meTimelineConnectionId = ConnectionHandler.getConnectionID(
  historyViewerId,
  'TimelineFeedList_timeline',
  {teamIds: null, eventTypes: null, archived: false}
)

const readMeTimelineEdges = (environment: Environment) => {
  const source = environment.getStore().getSource()
  const edgeIds = (source.get(meTimelineConnectionId)?.edges as {__refs: string[]}).__refs
  return edgeIds.map((edgeId) => {
    const {__typename, cursor, node} = source.get(edgeId)!
    return {typename: __typename, cursor, nodeId: (node as {__ref: string}).__ref}
  })
}

const readHistoryEdge = (environment: Environment, nodeId: string) => {
  const source = environment.getStore().getSource()
  const edgeIds = (source.get(historyConnectionId)?.edges as {__refs: string[]}).__refs
  const edge = edgeIds
    .map((edgeId) => source.get(edgeId)!)
    .find(({node}) => (node as {__ref: string}).__ref === nodeId)
  return edge && {typename: edge.__typename, cursor: edge.cursor}
}

const readInsertedEventRow = (environment: Environment) => {
  const {isMissingData, historyNodes} = lookUpHistoryPage(environment)
  const [insertedNode] = historyNodes
  const insertedRecord = environment.getStore().getSource().get(standupEvent.id)
  return {
    isMissingData,
    fragmentsMissingData: listFragmentsMissingData(environment, historyNodes),
    insertedRow: insertedNode && {
      id: insertedNode.id,
      type: insertedRecord?.type,
      isActive: insertedNode.isActive,
      teamId: insertedRecord?.teamId,
      eventTeam: insertedNode.eventTeam
    }
  }
}

let consoleErrors: unknown[][]

beforeEach(() => {
  consoleErrors = []
  jest.spyOn(console, 'error').mockImplementation((...errorArgs: unknown[]) => {
    consoleErrors.push(errorArgs)
  })
})

afterEach(() => {
  window.history.replaceState(null, '', '/')
  jest.restoreAllMocks()
  expect(consoleErrors).toEqual([])
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

test.each([
  {about: 'nothing in the URL', search: ''},
  {about: 'History filtered to team t2', search: '?about=team&teamId=t2'}
])(
  'a standup ended on team t1 lands first in History, once, and on /me as before, with $about',
  ({search}) => {
    window.history.replaceState(null, '', `/notifications/history${search}`)
    const environment = createEnvironment()
    endStandup(environment)
    expect(readMeTimelineEdges(environment)).toEqual([
      {typename: 'TimelineEventEdge', cursor: standupMeeting.endedAt, nodeId: standupEvent.id}
    ])
    endStandup(environment)
    expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([
      standupEvent.id,
      seededRetroEvent.id
    ])
    expect(readHistoryEdge(environment, standupEvent.id)).toEqual({
      typename: 'HistoryEdge',
      cursor: null
    })
    expect(readInsertedEventRow(environment)).toEqual({
      isMissingData: false,
      fragmentsMissingData: [],
      insertedRow: {
        id: standupEvent.id,
        type: 'TEAM_PROMPT_COMPLETE',
        isActive: true,
        teamId: 't1',
        eventTeam: {id: 't1', name: 'C Team'}
      }
    })
  }
)

let historyRowsResult: ReturnType<typeof useHistoryRows>

const HistoryProbe = ({queryRef}: {queryRef: useHistoryRows_query$key}) => {
  historyRowsResult = useHistoryRows(queryRef)
  return null
}

const renderHistory = async (environment: Environment, root: Root) => {
  const queryData = await fetchQuery<HistoryRouteQueryTypes>(
    environment,
    HistoryRouteQuery,
    historyPageVariables,
    {fetchPolicy: 'store-or-network'}
  ).toPromise()
  if (!queryData) throw new Error('The History page is not in the store')
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <HistoryProbe queryRef={queryData} />
      </RelayEnvironmentProvider>
    )
  )
}

test('a standup that ends while History is open shows as its first row', async () => {
  const environment = createEnvironment()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await renderHistory(environment, root)
  await act(async () => endStandup(environment))
  expect(historyRowsResult.rows.map(({kind, id}) => [kind, id])).toEqual([
    ['meeting', standupEvent.id],
    ['meeting', seededRetroEvent.id]
  ])
  jest.useFakeTimers()
  await act(async () => root.unmount())
  jest.useRealTimers()
  container.remove()
})
