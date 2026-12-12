import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import type {Environment, GraphQLResponse} from 'relay-runtime'
import createHandAnsweredEnvironment from '../../../../mutations/__tests__/createHandAnsweredEnvironment'
import {createQueryRefs, type QueryRefs} from '../../../../routing/queryRefs'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationDetailPaneRoot from '../NotificationDetailPaneRoot'
import usePreloadPaneNeighbours, {PANE_PRELOAD_SETTLE_MS} from '../usePreloadPaneNeighbours'

let mockQueryRefs: QueryRefs
let mockLoaderRenderCount: number

jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useRouteContext: () => ({queryRefs: mockQueryRefs})
}))
jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (template: TemplateStringsArray) => {
    const [, artifactName] =
      template.join('').match(/(?:query|fragment|mutation|subscription)\s+(\w+)/) ?? []
    return jest.requireActual(`../../../../__generated__/${artifactName}.graphql`).default
  }
}))
jest.mock('../NotificationDetailPicker', () => ({__esModule: true, default: () => null}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../CentredPaneLoader', () => ({
  __esModule: true,
  default: () => {
    mockLoaderRenderCount++
    return <div data-loader='' />
  }
}))
jest.mock('../../../../components/ErrorBoundary', () => ({
  __esModule: true,
  default: ({children}: {children: ReactNode}) => children
}))

const rowIds = ['n1', 'n2']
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

let environment: Environment
let answer: (response: GraphQLResponse) => void
let sentVariables: unknown[]
let container: HTMLElement
let root: Root
let consoleError: jest.SpyInstance

const InboxPane = ({selectedRowId}: {selectedRowId: string}) => {
  usePreloadPaneNeighbours(rowIds, () => 'notification', selectedRowId)
  return (
    <NotificationDetailPaneRoot key={selectedRowId} notificationId={selectedRowId} burst={null} />
  )
}

const renderInboxPane = (selectedRowId: string) =>
  act(() =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <InboxPane selectedRowId={selectedRowId} />
      </RelayEnvironmentProvider>
    )
  )

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  jest.useFakeTimers()
  const handAnswered = createHandAnsweredEnvironment({})
  environment = handAnswered.environment
  answer = handAnswered.answer
  sentVariables = handAnswered.sentVariables
  mockQueryRefs = createQueryRefs(environment, new Set())
  mockLoaderRenderCount = 0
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

test('moving down renders the next pane from the preload with no loader', async () => {
  renderInboxPane('n1')
  await act(async () => answer(missingNotificationAnswer))
  expect(container.querySelector('[data-loader]')).toBeNull()
  act(() => jest.advanceTimersByTime(PANE_PRELOAD_SETTLE_MS))
  expect(sentVariables).toEqual([{notificationId: 'n1'}, {notificationId: 'n2'}])
  await act(async () => answer(missingNotificationAnswer))
  mockLoaderRenderCount = 0
  renderInboxPane('n2')
  expect(mockLoaderRenderCount).toBe(0)
  expect(container.textContent).toBe('That notification was not found.')
  expect(sentVariables).toHaveLength(2)
})
