import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {
  Environment,
  type GraphQLResponse,
  Network,
  Observable,
  RecordSource,
  Store,
  type Variables
} from 'relay-runtime'
import type {Sink} from 'relay-runtime/network/RelayObservable'
import {createQueryRefs, type QueryRefs} from '../../../../routing/queryRefs'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {PaneTarget} from '../getPaneQuery'
import usePreloadPaneNeighbours from '../usePreloadPaneNeighbours'

let mockQueryRefs: QueryRefs

jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useRouteContext: () => ({queryRefs: mockQueryRefs})
}))

interface SentOperation {
  name: string
  operationKind: string
  variables: Variables
  sink: Sink<GraphQLResponse>
}

const paneQueryNames = [
  'NotificationDetailPaneQuery',
  'PastMeetingPaneQuery',
  'SupportThreadPaneQuery',
  'WhatsNewPaneQuery'
]
const missingNotificationAnswer: GraphQLResponse = {
  data: {
    viewer: {
      id: 'user1',
      organizations: [],
      picture: null,
      preferredName: 'Maya',
      notification: null
    }
  }
}
const kindsByPrefix: Record<string, PaneTarget['kind']> = {
  n: 'notification',
  m: 'meeting',
  s: 'supportThread',
  w: 'whatsNew'
}
const getKind = (id: string) => kindsByPrefix[id[0]!] ?? null
const notificationRowIds = Array.from({length: 12}, (_, idx) => `n${idx + 1}`)

let sentOperations: SentOperation[]
let container: HTMLElement
let root: Root
let consoleError: jest.SpyInstance

const Preloader = ({rowIds, selectedRowId}: {rowIds: string[]; selectedRowId: string | null}) => {
  usePreloadPaneNeighbours(rowIds, getKind, selectedRowId)
  return null
}

const renderPreloader = (rowIds: string[], selectedRowId: string | null) =>
  act(() => root.render(<Preloader rowIds={rowIds} selectedRowId={selectedRowId} />))

const advance = (ms: number) => act(() => jest.advanceTimersByTime(ms))

const sentNotificationIds = () => sentOperations.map(({variables}) => variables.notificationId)

const spyOnLeases = () => {
  const releases = jest.fn()
  const lease = mockQueryRefs.lease
  const leases = jest.spyOn(mockQueryRefs, 'lease').mockImplementation((queryRef) => {
    const release = lease(queryRef)
    return () => {
      releases()
      release()
    }
  })
  return {leases, releases}
}

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  jest.useFakeTimers()
  sentOperations = []
  const environment = new Environment({
    network: Network.create((params, variables) =>
      Observable.create<GraphQLResponse>((sink) => {
        sentOperations.push({
          name: params.name,
          operationKind: params.operationKind,
          variables,
          sink
        })
      })
    ),
    store: new Store(new RecordSource())
  })
  mockQueryRefs = createQueryRefs(environment, new Set())
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  try {
    act(() => root.unmount())
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    jest.restoreAllMocks()
    jest.clearAllTimers()
    jest.useRealTimers()
  }
})

test('nothing is requested until the selection has rested 200 ms', () => {
  renderPreloader(['n1', 'n2', 'n3'], 'n2')
  advance(199)
  expect(sentOperations).toHaveLength(0)
  advance(1)
  expect(sentOperations).toHaveLength(2)
  expect(sentNotificationIds()).toEqual(['n1', 'n3'])
})

test('holding J through ten rows sends no preload until it stops', () => {
  renderPreloader(notificationRowIds, 'n1')
  notificationRowIds.slice(1, 11).forEach((rowId) => {
    advance(50)
    renderPreloader(notificationRowIds, rowId)
  })
  advance(199)
  expect(sentOperations).toHaveLength(0)
  advance(1)
  expect(sentNotificationIds()).toEqual(['n10', 'n12'])
})

test('a neighbour that stops being one is released', () => {
  const {leases, releases} = spyOnLeases()
  renderPreloader(['n1', 'n2', 'n3', 'n4'], 'n2')
  advance(200)
  expect(leases).toHaveBeenCalledTimes(2)
  renderPreloader(['n1', 'n2', 'n3', 'n4'], 'n2')
  advance(200)
  expect(leases).toHaveBeenCalledTimes(2)
  expect(releases).toHaveBeenCalledTimes(0)
  renderPreloader(['n1', 'n2', 'n3', 'n4'], 'n3')
  expect(releases).toHaveBeenCalledTimes(2)
  advance(200)
  expect(leases).toHaveBeenCalledTimes(4)
  act(() => root.unmount())
  expect(releases).toHaveBeenCalledTimes(4)
  root = createRoot(container)
})

test('preloading sends queries only, and only the panes’ own queries', () => {
  const rowIds = ['n1', 'm1', 's1', 'w1', 'n2']
  rowIds.forEach((rowId) => {
    renderPreloader(rowIds, rowId)
    advance(200)
  })
  expect(sentOperations.length).toBeGreaterThan(0)
  expect(sentOperations.filter(({operationKind}) => operationKind !== 'query')).toEqual([])
  expect(new Set(sentOperations.map(({name}) => name))).toEqual(new Set(paneQueryNames))
})

test('a neighbour whose query is already in the store and settled is not fetched again', () => {
  const rowIds = ['n1', 'n2', 'n3', 'n4']
  renderPreloader(rowIds, 'n2')
  advance(200)
  act(() => sentOperations.forEach(({sink}) => sink.next(missingNotificationAnswer)))
  act(() => sentOperations.forEach(({sink}) => sink.complete()))
  renderPreloader(rowIds, 'n3')
  advance(200)
  expect(sentNotificationIds()).toEqual(['n1', 'n3', 'n2', 'n4'])
  renderPreloader(rowIds, 'n2')
  advance(200)
  expect(sentNotificationIds()).toEqual(['n1', 'n3', 'n2', 'n4'])
})

test('the What’s new query is requested once however many What’s new rows are neighbours', () => {
  const {leases, releases} = spyOnLeases()
  const rowIds = ['w1', 'w2', 'w3']
  renderPreloader(rowIds, 'w2')
  advance(200)
  renderPreloader(rowIds, 'w3')
  advance(200)
  expect(sentOperations.map(({name}) => name)).toEqual(['WhatsNewPaneQuery'])
  expect(leases).toHaveBeenCalledTimes(1)
  expect(releases).toHaveBeenCalledTimes(0)
})
