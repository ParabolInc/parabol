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
import {createQueryRefs, type QueryRefs} from '../../../../routing/queryRefs'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {PaneTarget} from '../getPaneQuery'
import usePreloadPaneNeighbours from '../usePreloadPaneNeighbours'

let mockQueryRefs: QueryRefs

jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useRouteContext: () => ({queryRefs: mockQueryRefs})
}))

const kindsByPrefix: Record<string, PaneTarget['kind']> = {
  n: 'notification',
  m: 'meeting',
  s: 'supportThread',
  w: 'whatsNew'
}
const getKind = (id: string) => kindsByPrefix[id[0]!] ?? null
const notificationRowIds = Array.from({length: 12}, (_, idx) => `n${idx + 1}`)

let sentVariables: Variables[]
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

const sentNotificationIds = () => sentVariables.map(({notificationId}) => notificationId)

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  jest.useFakeTimers()
  sentVariables = []
  const environment = new Environment({
    network: Network.create((_params, variables) =>
      Observable.create<GraphQLResponse>(() => {
        sentVariables.push(variables)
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

test('holding J through ten rows sends no preload until it stops', () => {
  renderPreloader(notificationRowIds, 'n1')
  notificationRowIds.slice(1, 11).forEach((rowId) => {
    advance(50)
    renderPreloader(notificationRowIds, rowId)
  })
  advance(199)
  expect(sentVariables).toHaveLength(0)
  advance(1)
  expect(sentNotificationIds()).toEqual(['n10', 'n12'])
})
