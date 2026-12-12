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
import {isInScope} from '../../filterInboxNotifications'
import getHistorySections from '../getHistorySections'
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

const makeRetroEvent = (
  id: string,
  createdAt: string,
  isActive: boolean,
  team: {id: string; name: string} | null = {id: 'team1', name: 'C Team'}
) => ({
  __typename: 'TimelineEventCompletedRetroMeeting',
  __isTimelineEvent: 'TimelineEventCompletedRetroMeeting',
  id,
  createdAt,
  type: 'retroComplete',
  isActive,
  eventTeam: team,
  team,
  meeting: {
    id: `meeting-${id}`,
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

const makeWhatsNewEntry = (id: string, createdAt: string) => ({
  __typename: 'WhatsNewEntry',
  id,
  createdAt,
  title: 'Embed blocks'
})

const retroEvent = makeRetroEvent('event1', '2026-12-03T10:00:00.000Z', true)
const archivedRetroEvent = makeRetroEvent('event2', '2026-12-02T10:00:00.000Z', false)
const removalFromDesign = makeKickedOut('kicked1', '2026-12-03T09:00:30.000Z', 'user2', 'Design')
const removalFromResearch = makeKickedOut(
  'kicked2',
  '2026-12-03T09:00:00.000Z',
  'user2',
  'Research'
)
const hiddenMention = {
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
const retroEventWithoutTeam = makeRetroEvent('event3', '2026-12-01T10:00:00.000Z', true, null)
const removalByStranger = makeKickedOut('kicked3', '2026-11-30T09:00:00.000Z', 'user9', 'Ops')

const firstPageNodes = [
  retroEvent,
  removalFromDesign,
  removalFromResearch,
  hiddenMention,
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
        data: makeHistoryPage([removalByStranger], firstPageNodes.length + 1, false)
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

const renderHistory = async (environment: Environment, pageVariables = firstPageVariables) => {
  const queryData = await fetchQuery<HistoryListPaginationQueryTypes>(
    environment,
    HistoryListPaginationQuery,
    pageVariables,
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
  expect(consoleErrors).toEqual([])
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
})

test('asks for the next page after the last cursor and keeps the list’s order', async () => {
  const environment = createEnvironment()
  seedFirstPage(environment)
  await renderHistory(environment)
  await act(async () => historyRowsResult.loadNext(50))
  expect(requestsSent).toEqual([
    {
      name: 'HistoryListPaginationQuery',
      variables: {
        first: 50,
        after: lastCursorOnFirstPage,
        scope: null,
        meetingTypes: null,
        includeNotifications: null
      }
    }
  ])
  expect(historyRowsResult.rows.map(({id}) => id)).toEqual(['event1', 'kicked1', 'kicked3'])
  expect(historyRowsResult.hasNext).toBe(false)
  expect(historyRowsResult.isLoadingNext).toBe(false)
})

test('a load scoped to a team and a bare load keep separate lists, and the next page keeps the scope', async () => {
  const environment = createEnvironment()
  seedFirstPage(environment)
  const teamPageVariables = {first: 20, scope: {teamIds: ['team1']}}
  environment.commitPayload(
    createOperationDescriptor(HistoryListPaginationQuery, teamPageVariables),
    makeHistoryPage([retroEvent], 1, true)
  )
  await renderHistory(environment, teamPageVariables)
  expect(historyRowsResult.rows.map(({id}) => id)).toEqual(['event1'])
  await act(async () => historyRowsResult.loadNext(50))
  expect(requestsSent).toEqual([
    {
      name: 'HistoryListPaginationQuery',
      variables: {
        first: 50,
        after: 'cursor1',
        scope: {teamIds: ['team1']},
        meetingTypes: null,
        includeNotifications: null
      }
    }
  ])
  expect(historyRowsResult.rows.map(({id}) => id)).toEqual(['event1', 'kicked3'])
  await renderHistory(environment)
  expect(historyRowsResult.rows.map(({id}) => id)).toEqual(['event1', 'kicked1'])
  expect(historyRowsResult.hasNext).toBe(true)
})

test('a team’s picked show keeps its own list, and the next page keeps the show', async () => {
  const environment = createEnvironment()
  seedFirstPage(environment)
  const pickedShowVariables = {
    first: 20,
    scope: {teamIds: ['team1']},
    meetingTypes: ['retrospective' as const],
    includeNotifications: false
  }
  environment.commitPayload(
    createOperationDescriptor(HistoryListPaginationQuery, pickedShowVariables),
    makeHistoryPage([retroEvent], 1, true)
  )
  await renderHistory(environment, pickedShowVariables)
  expect(historyRowsResult.rows.map(({id}) => id)).toEqual(['event1'])
  await act(async () => historyRowsResult.loadNext(50))
  expect(requestsSent).toEqual([
    {
      name: 'HistoryListPaginationQuery',
      variables: {...pickedShowVariables, first: 50, after: 'cursor1'}
    }
  ])
  await renderHistory(environment)
  expect(historyRowsResult.rows.map(({id}) => id)).toEqual(['event1', 'kicked1'])
})

test('keeps a meeting whose team did not resolve, with no scope option', async () => {
  const environment = createEnvironment()
  seedFirstPage(environment, [retroEventWithoutTeam])
  await renderHistory(environment)
  const {meetingRows} = readRowsByKind()
  expect(meetingRows.map(({id, scope}) => ({id, scope}))).toEqual([
    {id: 'event3', scope: {kind: 'team', option: null}}
  ])
})

const whatsNewEntry = makeWhatsNewEntry('WhatsNew:fixtureEntry', '2026-12-03T09:30:00.000Z')

test('a What’s new entry becomes a whatsNew row in its place', async () => {
  const environment = createEnvironment()
  seedFirstPage(environment, [retroEvent, whatsNewEntry, removalFromDesign])
  await renderHistory(environment)
  expect(historyRowsResult.rows.map(({kind, id}) => [kind, id])).toEqual([
    ['meeting', 'event1'],
    ['whatsNew', 'WhatsNew:fixtureEntry'],
    ['notification', 'kicked1']
  ])
  const whatsNewRows = historyRowsResult.rows.flatMap((row) =>
    row.kind === 'whatsNew' ? [row] : []
  )
  expect(
    whatsNewRows.map(({createdAt, scope, burstCandidate, burst}) => ({
      createdAt,
      scope,
      burstCandidate,
      burst
    }))
  ).toEqual([{createdAt: whatsNewEntry.createdAt, scope: null, burstCandidate: null, burst: null}])
})

test('a kind filter with no id drops it', async () => {
  const environment = createEnvironment()
  seedFirstPage(environment, [retroEvent, whatsNewEntry, removalFromDesign])
  await renderHistory(environment)
  const {rows} = historyRowsResult
  expect(rows.map(({id}) => id)).toContain('WhatsNew:fixtureEntry')
  for (const kind of ['organization', 'team', 'page'] as const) {
    const keptIds = rows.filter((row) => isInScope(row, {kind, id: null})).map(({id}) => id)
    expect(keptIds).not.toContain('WhatsNew:fixtureEntry')
  }
  expect(rows.filter((row) => isInScope(row, {kind: 'all'})).map(({id}) => id)).toContain(
    'WhatsNew:fixtureEntry'
  )
})

const makeSupportThread = (id: string, status: 'open' | 'resolved', lastMessageAt: string) => ({
  __typename: 'SupportThread',
  id,
  status,
  threadStatus: status,
  subject: 'Billing question',
  createdAt: '2026-11-20T10:00:00',
  lastMessageAt,
  organization: {id: 'org1', name: 'Acme'},
  lastMessage: {
    id: `message-${id}`,
    plaintextContent: 'Done. Your trial is extended.',
    author: {name: 'Maya', isStaff: true}
  },
  members: [{name: 'Maya', isStaff: true}]
})

const openSupportThread = makeSupportThread('supportThread:open', 'open', '2026-12-03T09:45:00')

const readSupportThreadRows = () =>
  historyRowsResult.rows.flatMap((row) => (row.kind === 'supportThread' ? [row] : []))

test('a conversation row is dated by its latest message and grouped by it', async () => {
  const environment = createEnvironment()
  seedFirstPage(environment, [retroEvent, openSupportThread, removalFromDesign])
  await renderHistory(environment)
  expect(historyRowsResult.rows.map(({kind, id}) => [kind, id])).toEqual([
    ['meeting', 'event1'],
    ['supportThread', 'supportThread:open'],
    ['notification', 'kicked1']
  ])
  const [supportThreadRow] = readSupportThreadRows()
  expect(supportThreadRow!.createdAt).toBe(openSupportThread.lastMessageAt)
  expect(supportThreadRow!.burstCandidate).toBeNull()
  expect(supportThreadRow!.burst).toBeNull()
  const sectionLabels = getHistorySections(
    [supportThreadRow!],
    new Date('2026-12-03T12:00:00').getTime()
  ).map(({label}) => label)
  expect(sectionLabels).toEqual(['Today'])
})

test('a conversation node is never read as a notification', async () => {
  const environment = createEnvironment()
  const resolvedSupportThread = makeSupportThread(
    'supportThread:resolved',
    'resolved',
    '2026-12-02T09:00:00'
  )
  seedFirstPage(environment, [openSupportThread, resolvedSupportThread])
  await renderHistory(environment)
  expect(historyRowsResult.rows.map(({kind, id}) => [kind, id])).toEqual([
    ['supportThread', 'supportThread:open'],
    ['supportThread', 'supportThread:resolved']
  ])
  expect(readRowsByKind().notificationRows).toEqual([])
  expect(historyRowsResult.leftTeamNotificationIds).toEqual(new Set())
})

test('the Organization scope keeps it; Team drops it', async () => {
  const environment = createEnvironment()
  seedFirstPage(environment, [retroEvent, openSupportThread])
  await renderHistory(environment)
  const [supportThreadRow] = readSupportThreadRows()
  expect(supportThreadRow!.scope).toEqual({
    kind: 'organization',
    option: {id: 'org1', name: 'Acme'}
  })
  const keptIdsFor = (scopeFilter: Parameters<typeof isInScope>[1]) =>
    historyRowsResult.rows.filter((row) => isInScope(row, scopeFilter)).map(({id}) => id)
  expect(keptIdsFor({kind: 'organization', id: null})).toEqual(['supportThread:open'])
  expect(keptIdsFor({kind: 'organization', id: 'org1'})).toEqual(['supportThread:open'])
  expect(keptIdsFor({kind: 'organization', id: 'org2'})).toEqual([])
  expect(keptIdsFor({kind: 'team', id: null})).toEqual(['event1'])
})
