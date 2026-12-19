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
import EndCheckInMutation from '../../__generated__/EndCheckInMutation.graphql'
import EndRetrospectiveMutation from '../../__generated__/EndRetrospectiveMutation.graphql'
import EndSprintPokerMutation from '../../__generated__/EndSprintPokerMutation.graphql'
import EndTeamPromptMutation from '../../__generated__/EndTeamPromptMutation.graphql'
import HistoryRouteQuery, {
  type HistoryRouteQuery as HistoryRouteQueryTypes
} from '../../__generated__/HistoryRouteQuery.graphql'
import TimelineFeedListPaginationQuery from '../../__generated__/TimelineFeedListPaginationQuery.graphql'
import useEndTeamHealthMutation from '../../__generated__/useEndTeamHealthMutation.graphql'
import type {useHistoryRows_query$key} from '../../__generated__/useHistoryRows_query.graphql'
import useHistoryRows from '../../modules/notifications/history/useHistoryRows'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import handleAddTimelineEvent from '../handlers/handleAddTimelineEvent'
import fillUnsentPayloadFields from './fillUnsentPayloadFields'
import getConnectionNodeIds from './getConnectionNodeIds'
import listFragmentsMissingData from './listFragmentsMissingData'
import seedHistoryPage, {
  getTeamHistoryConnectionId,
  historyConnectionId,
  historyPageVariables,
  historyViewerId,
  lookUpHistoryPage,
  lookUpTeamHistoryPage,
  makeSeededRetroEvent,
  readHistoryEdge,
  type SeededHistory,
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
  autoEndsAt: null,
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

const createEnvironment = (seededHistory?: SeededHistory) => {
  const environment = new Environment({
    network: Network.create(async () => ({data: {}})),
    store: new Store(new RecordSource())
  })
  seedHistoryPage(environment, null, seededHistory)
  seedMeTimeline(environment)
  return environment
}

const endStandup = (environment: Environment, endedEvent = standupEvent) => {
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
        timelineEvent: endedEvent
      }
    }
  )
  commitLocalUpdate(environment, (store) => {
    handleAddTimelineEvent(store.get(standupMeeting.id)!, store.get(endedEvent.id)!, store)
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
    window.history.replaceState(null, '', `/inbox/history${search}`)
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

test.each([
  {about: 'nothing in the URL', search: ''},
  {about: 'History filtered to team t2', search: '?about=team&teamId=t2'}
])(
  'a standup ended on team t1 lands in All and in t1, once, and never in t2, with $about',
  ({search}) => {
    window.history.replaceState(null, '', `/inbox/history${search}`)
    const environment = createEnvironment()
    seedHistoryPage(environment, 't1')
    seedHistoryPage(environment, 't2')
    endStandup(environment)
    endStandup(environment)
    expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([
      standupEvent.id,
      seededRetroEvent.id
    ])
    expect(getConnectionNodeIds(environment, getTeamHistoryConnectionId('t1'))).toEqual([
      standupEvent.id,
      seededRetroEvent.id
    ])
    expect(getConnectionNodeIds(environment, getTeamHistoryConnectionId('t2'))).toEqual([
      seededRetroEvent.id
    ])
    const {isMissingData, historyNodes} = lookUpTeamHistoryPage(environment, 't1')
    expect(isMissingData).toBe(false)
    expect(listFragmentsMissingData(environment, historyNodes)).toEqual([])
    expect(historyNodes[0]).toMatchObject({id: standupEvent.id, isActive: true})
  }
)

describe('in date order', () => {
  const newestRetroEvent = makeSeededRetroEvent('newest', '2026-12-05T10:00:00.000Z')
  const middleRetroEvent = makeSeededRetroEvent('middle', '2026-12-03T10:00:00.000Z')
  const loadedRows = [newestRetroEvent, middleRetroEvent, seededRetroEvent]
  const loadedRowIds = loadedRows.map(({id}) => id)
  const makeStandupEventCreatedAt = (idSuffix: string, createdAt: string) => ({
    ...standupEvent,
    id: `event-standup-${idSuffix}`,
    createdAt
  })
  const standupBetweenMiddleAndOldest = makeStandupEventCreatedAt(
    'between',
    '2026-12-02T10:00:00.000Z'
  )
  const standupNewerThanLoaded = makeStandupEventCreatedAt('newer', '2026-12-06T10:00:00.000Z')
  const standupOlderThanLoaded = makeStandupEventCreatedAt('older', '2026-11-30T10:00:00.000Z')

  test('a standup that ended between the second and third loaded rows lands third, once', () => {
    const environment = createEnvironment({rows: loadedRows, hasNextPage: true})
    endStandup(environment, standupBetweenMiddleAndOldest)
    endStandup(environment, standupBetweenMiddleAndOldest)
    expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([
      newestRetroEvent.id,
      middleRetroEvent.id,
      standupBetweenMiddleAndOldest.id,
      seededRetroEvent.id
    ])
    expect(readHistoryEdge(environment, standupBetweenMiddleAndOldest.id)).toEqual({
      typename: 'HistoryEdge',
      cursor: null
    })
  })

  test('a standup that ended after every loaded row lands first', () => {
    const environment = createEnvironment({rows: loadedRows, hasNextPage: true})
    endStandup(environment, standupNewerThanLoaded)
    expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([
      standupNewerThanLoaded.id,
      ...loadedRowIds
    ])
  })

  test.each([
    {hasNextPage: true, expectedNodeIds: loadedRowIds},
    {hasNextPage: false, expectedNodeIds: [...loadedRowIds, standupOlderThanLoaded.id]}
  ])(
    'a standup older than every loaded row is skipped while hasNextPage is true and appended when it is false, with hasNextPage $hasNextPage',
    ({hasNextPage, expectedNodeIds}) => {
      const environment = createEnvironment({rows: loadedRows, hasNextPage})
      endStandup(environment, standupOlderThanLoaded)
      expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual(expectedNodeIds)
      expect(readMeTimelineEdges(environment)).toEqual([
        {
          typename: 'TimelineEventEdge',
          cursor: standupMeeting.endedAt,
          nodeId: standupOlderThanLoaded.id
        }
      ])
    }
  )
})

const makeEndedEvent = (typename: string, meeting: {id: string}) => ({
  __typename: typename,
  __isTimelineEvent: typename,
  id: `event-${meeting.id}`,
  createdAt: '2026-12-07T11:00:00.000Z',
  type: typename,
  isActive: true,
  teamId: 't1',
  team: {id: 't1', name: 'C Team'},
  eventTeam: {id: 't1', name: 'C Team'},
  meeting
})

const endedMeetingBase = {
  endedAt: '2026-12-07T11:00:00.000Z',
  autoEndsAt: null,
  teamId: 't1',
  locked: false,
  summaryPageId: null,
  commentCount: 2,
  taskCount: 1,
  organization: {id: 'org1', viewerOrganizationUser: {id: 'orgUser1'}}
}

test.each([
  {
    mutation: 'EndRetrospective',
    request: EndRetrospectiveMutation,
    rootField: 'endRetrospective',
    eventTypename: 'TimelineEventCompletedRetroMeeting',
    meeting: {
      ...endedMeetingBase,
      id: 'meeting-retro-ended',
      name: 'Retro 7',
      meetingType: 'retrospective',
      reflectionCount: 9,
      topicCount: 3
    }
  },
  {
    mutation: 'EndCheckIn',
    request: EndCheckInMutation,
    rootField: 'endCheckIn',
    eventTypename: 'TimelineEventCompletedActionMeeting',
    meeting: {
      ...endedMeetingBase,
      id: 'meeting-check-in-ended',
      name: 'Check-in 7',
      meetingType: 'action',
      agendaItemCount: 4
    }
  },
  {
    mutation: 'EndSprintPoker',
    request: EndSprintPokerMutation,
    rootField: 'endSprintPoker',
    eventTypename: 'TimelineEventPokerComplete',
    meeting: {
      ...endedMeetingBase,
      id: 'meeting-poker-ended',
      name: 'Poker 7',
      meetingType: 'poker',
      storyCount: 5
    }
  },
  {
    mutation: 'useEndTeamHealth',
    request: useEndTeamHealthMutation,
    rootField: 'endTeamHealth',
    eventTypename: 'TimelineEventTeamHealthComplete',
    meeting: {
      ...endedMeetingBase,
      id: 'meeting-team-health-ended',
      name: 'Team Health 7',
      meetingType: 'teamHealth'
    }
  }
])(
  'an event from $mutation lands first in History and reads back whole',
  ({request, rootField, eventTypename, meeting}) => {
    const environment = createEnvironment()
    const endedEvent = makeEndedEvent(eventTypename, meeting)
    environment.commitPayload(
      createOperationDescriptor(request, {meetingId: meeting.id}),
      fillUnsentPayloadFields(request, {
        [rootField]: {meeting, timelineEvent: endedEvent}
      })
    )
    commitLocalUpdate(environment, (store) => {
      handleAddTimelineEvent(store.get(meeting.id)!, store.get(endedEvent.id)!, store)
    })
    const {isMissingData, historyNodes} = lookUpHistoryPage(environment)
    expect(isMissingData).toBe(false)
    expect(listFragmentsMissingData(environment, historyNodes)).toEqual([])
    expect(
      historyNodes.map(
        (historyNode) =>
          historyNode && {
            id: historyNode.id,
            isActive: historyNode.isActive,
            eventTeam: historyNode.eventTeam
          }
      )
    ).toEqual([
      {id: endedEvent.id, isActive: true, eventTeam: {id: 't1', name: 'C Team'}},
      {id: seededRetroEvent.id, isActive: true, eventTeam: {id: 't1', name: 'C Team'}}
    ])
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
