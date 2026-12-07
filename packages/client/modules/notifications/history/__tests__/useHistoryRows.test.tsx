import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  createOperationDescriptor,
  Environment,
  fetchQuery,
  Network,
  RecordSource,
  type RequestParameters,
  Store,
  type Variables
} from 'relay-runtime'
import HistoryListPaginationQuery, {
  type HistoryListPaginationQuery as HistoryListPaginationQueryTypes
} from '../../../../__generated__/HistoryListPaginationQuery.graphql'
import type {useHistoryRows_query$key} from '../../../../__generated__/useHistoryRows_query.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import useHistoryRows from '../useHistoryRows'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (fragmentSource: TemplateStringsArray) => {
    const [, fragmentName] = fragmentSource[0]!.match(/fragment (\w+) on/)!
    return jest.requireActual(`../../../../__generated__/${fragmentName}.graphql`).default
  }
}))

const viewerId = 'user1'
const firstPageVariables = {first: 20}
const firstPageOperation = createOperationDescriptor(HistoryListPaginationQuery, firstPageVariables)

const makeRetroEvent = (id: string, createdAt: string, isActive: boolean) => ({
  __typename: 'TimelineEventCompletedRetroMeeting',
  __isTimelineEvent: 'TimelineEventCompletedRetroMeeting',
  id,
  createdAt,
  type: 'retroComplete',
  isActive,
  teamId: 'team1',
  eventTeam: {id: 'team1', name: 'C Team'},
  team: {id: 'team1', name: 'C Team'},
  meeting: {
    id: `meeting-${id}`,
    name: 'Sprint 42 Retro',
    commentCount: 2,
    reflectionCount: 12,
    taskCount: 3,
    topicCount: 4,
    locked: false,
    organization: {id: 'org1', viewerOrganizationUser: {id: 'orgUser1'}},
    summaryPageId: null
  }
})

const makeKickedOut = (id: string, createdAt: string, evictorId: string, teamName: string) => ({
  __typename: 'NotifyKickedOut',
  __isNotification: 'NotifyKickedOut',
  id,
  type: 'KICKED_OUT',
  status: 'UNREAD',
  createdAt,
  evictor: {id: evictorId, preferredName: 'Dana Lee', picture: ''},
  organization: {id: 'org2', name: 'Globex'},
  team: {id: `team-${teamName}`, name: teamName}
})

const makeResponseMentioned = (id: string, createdAt: string, teamId: string) => ({
  __typename: 'NotifyResponseMentioned',
  __isNotification: 'NotifyResponseMentioned',
  id,
  type: 'RESPONSE_MENTIONED',
  status: 'UNREAD',
  createdAt,
  response: {id: `response-${id}`, user: {id: 'user3', preferredName: 'Lee Park', picture: ''}},
  meeting: {
    __typename: 'TeamPromptMeeting',
    id: `meeting-${id}`,
    name: 'Daily Standup',
    team: {id: teamId, name: 'Other Team'}
  }
})

const retroEvent = makeRetroEvent('event1', '2026-12-03T10:00:00.000Z', true)
const archivedRetroEvent = makeRetroEvent('event2', '2026-12-02T10:00:00.000Z', false)
const kickedOutFromDesign = makeKickedOut('kicked1', '2026-12-03T09:00:30.000Z', 'user2', 'Design')
const kickedOutFromResearch = makeKickedOut(
  'kicked2',
  '2026-12-03T09:00:00.000Z',
  'user2',
  'Research'
)
const mentioned = {
  __typename: 'NotifyMentioned',
  __isNotification: 'NotifyMentioned',
  id: 'mentioned1',
  type: 'MENTIONED',
  status: 'READ',
  createdAt: '2026-12-03T08:00:00.000Z',
  senderName: 'Lee Park',
  senderPicture: null
}
const responseMentionedInLeftTeam = makeResponseMentioned(
  'mentioned2',
  '2026-12-03T07:00:00.000Z',
  'team-left'
)
const eventWithoutTeam = {
  __typename: 'TimelineEventJoinedParabol',
  __isTimelineEvent: 'TimelineEventJoinedParabol',
  id: 'event3',
  createdAt: '2026-12-01T10:00:00.000Z',
  type: 'joinedParabol',
  isActive: true,
  teamId: null,
  eventTeam: null
}
const kickedOutByStranger = makeKickedOut('kicked3', '2026-11-30T09:00:00.000Z', 'user9', 'Ops')

const firstPageNodes = [
  retroEvent,
  kickedOutFromDesign,
  kickedOutFromResearch,
  mentioned,
  responseMentionedInLeftTeam,
  archivedRetroEvent,
  null
]
const lastCursorOnFirstPage = `cursor${firstPageNodes.length}`

const makeHistoryPage = (
  nodes: (object | null)[],
  firstCursorNumber: number,
  hasNextPage: boolean
) => ({
  viewer: {
    id: viewerId,
    teams: [{id: 'team1'}],
    history: {
      edges: nodes.map((node, index) => ({cursor: `cursor${firstCursorNumber + index}`, node})),
      pageInfo: {hasNextPage, endCursor: `cursor${firstCursorNumber + nodes.length - 1}`}
    }
  }
})

const requestsSent: {name: string; variables: Variables}[] = []

const createEnvironment = () =>
  new Environment({
    network: Network.create(async (params: RequestParameters, variables: Variables) => {
      requestsSent.push({name: params.name, variables})
      return {
        data: makeHistoryPage([kickedOutByStranger], firstPageNodes.length + 1, false)
      }
    }),
    store: new Store(new RecordSource())
  })

const seedFirstPage = (environment: Environment, nodes: (object | null)[] = firstPageNodes) =>
  environment.commitPayload(firstPageOperation, makeHistoryPage(nodes, 1, true))

let root: Root
let container: HTMLElement
let historyRowsResult: ReturnType<typeof useHistoryRows>
let consoleErrors: unknown[][]

const HistoryProbe = ({queryRef}: {queryRef: useHistoryRows_query$key}) => {
  historyRowsResult = useHistoryRows(queryRef)
  return null
}

const renderHistory = async (environment: Environment) => {
  const queryData = await fetchQuery<HistoryListPaginationQueryTypes>(
    environment,
    HistoryListPaginationQuery,
    firstPageVariables,
    {fetchPolicy: 'store-or-network'}
  ).toPromise()
  if (!queryData) throw new Error('The first page is not in the store')
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <HistoryProbe queryRef={queryData} />
      </RelayEnvironmentProvider>
    )
  )
}

const unmountDroppingRelayCleanupTimer = async () => {
  jest.useFakeTimers()
  await act(async () => root.unmount())
  jest.useRealTimers()
}

beforeEach(() => {
  requestsSent.length = 0
  consoleErrors = []
  jest.spyOn(console, 'error').mockImplementation((...errorArgs: unknown[]) => {
    consoleErrors.push(errorArgs)
  })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await unmountDroppingRelayCleanupTimer()
  container.remove()
  jest.restoreAllMocks()
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

const readRowsByKind = () => ({
  meetingRows: historyRowsResult.rows.flatMap((row) => (row.kind === 'meeting' ? [row] : [])),
  notificationRows: historyRowsResult.rows.flatMap((row) =>
    row.kind === 'notification' ? [row] : []
  )
})

test('reads a page as a meeting row then a burst, dropping what History does not list', async () => {
  const environment = createEnvironment()
  seedFirstPage(environment)
  await renderHistory(environment)
  const {meetingRows, notificationRows} = readRowsByKind()
  expect(historyRowsResult.rows.map(({kind, id}) => [kind, id])).toEqual([
    ['meeting', 'event1'],
    ['notification', 'kicked1']
  ])
  expect(
    meetingRows.map(({createdAt, scope, burstCandidate, burst}) => ({
      createdAt,
      scope,
      burstCandidate,
      burst
    }))
  ).toEqual([
    {
      createdAt: retroEvent.createdAt,
      scope: {kind: 'team', option: {id: 'team1', name: 'C Team'}},
      burstCandidate: null,
      burst: null
    }
  ])
  expect(notificationRows.map(({status, burst}) => ({status, burst}))).toEqual([
    {
      status: 'UNREAD',
      burst: {
        notificationIds: ['kicked1', 'kicked2'],
        unreadIds: ['kicked1', 'kicked2'],
        teamNames: ['Design', 'Research']
      }
    }
  ])
  expect(historyRowsResult.leftTeamNotificationIds).toEqual(new Set(['mentioned2']))
  expect(historyRowsResult.hasNext).toBe(true)
  expect(historyRowsResult.isLoadingNext).toBe(false)
  expect(consoleErrors).toEqual([])
})

test('keeps every loaded meeting for its pane, an archived one included', async () => {
  const environment = createEnvironment()
  seedFirstPage(environment)
  await renderHistory(environment)
  const {meetingRows} = readRowsByKind()
  const {timelineEventRefsById} = historyRowsResult
  expect([...timelineEventRefsById.keys()]).toEqual(['event1', 'event2'])
  expect(meetingRows.map(({id}) => id)).toEqual(['event1'])
  expect(
    meetingRows.map(
      ({timelineEventRef}) => timelineEventRef === timelineEventRefsById.get('event1')
    )
  ).toEqual([true])
})

test('asks for the next page after the last cursor and keeps the list’s order', async () => {
  const environment = createEnvironment()
  seedFirstPage(environment)
  await renderHistory(environment)
  await act(async () => historyRowsResult.loadNext(50))
  expect(requestsSent).toEqual([
    {name: 'HistoryListPaginationQuery', variables: {first: 50, after: lastCursorOnFirstPage}}
  ])
  expect(historyRowsResult.rows.map(({id}) => id)).toEqual(['event1', 'kicked1', 'kicked3'])
  expect(historyRowsResult.hasNext).toBe(false)
  expect(historyRowsResult.isLoadingNext).toBe(false)
  expect(consoleErrors).toEqual([])
})

test('keeps a meeting whose team did not resolve, with no scope option', async () => {
  const environment = createEnvironment()
  seedFirstPage(environment, [eventWithoutTeam])
  await renderHistory(environment)
  const {meetingRows} = readRowsByKind()
  expect(meetingRows.map(({id, scope}) => ({id, scope}))).toEqual([
    {id: 'event3', scope: {kind: 'team', option: null}}
  ])
  expect(consoleErrors).toEqual([])
})
