import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, createElement} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {createOperationDescriptor, type Environment, type GraphQLResponse} from 'relay-runtime'
import whatsNewPaneQuery from '../../../../__generated__/WhatsNewPaneQuery.graphql'
import createHandAnsweredEnvironment from '../../../../mutations/__tests__/createHandAnsweredEnvironment'
import {createQueryRefs, type QueryRefs} from '../../../../routing/queryRefs'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import WhatsNewPaneRoot from '../../whatsNew/WhatsNewPaneRoot'

let mockQueryRefs: QueryRefs
let mockLoaderRenderCount: number
const mockShownQueryRefs: unknown[] = []

jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useRouteContext: () => ({queryRefs: mockQueryRefs})
}))
jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('../../../../utils/relay/renderLoader', () => ({
  Loader: () => {
    mockLoaderRenderCount++
    return <div data-loader='' />
  }
}))
jest.mock('../../whatsNew/WhatsNewSelectedEntryPane', () => ({
  __esModule: true,
  default: (props: {queryRef: unknown}) => {
    mockShownQueryRefs.push(props.queryRef)
    return createElement(
      jest.requireActual('../../whatsNew/WhatsNewSelectedEntryPane').default,
      props
    )
  }
}))
jest.mock('../../whatsNew/WhatsNewPane', () => ({
  __esModule: true,
  default: ({whatsNewEntry}: {whatsNewEntry: {id: string}}) => (
    <h2 data-whats-new-pane={whatsNewEntry.id} />
  )
}))

const darkModeEntry = {
  id: 'WhatsNew:darkMode',
  title: 'Dark mode',
  body: ['A paragraph about dark mode'],
  imageUrl: '/static/darkMode.png',
  thumbnailUrl: '/static/darkMode-thumbnail.png',
  imageAlt: 'An image of dark mode',
  media: null,
  actionLabel: 'Try it',
  actionPath: '/pages',
  createdAt: '2026-11-23T09:00:00.000Z',
  expiresAt: '2026-12-23T09:00:00.000Z',
  readAt: null
}
const viewerPayload = {
  viewer: {id: 'user1', unreadNotificationCount: 1, whatsNew: [darkModeEntry]}
}
const viewerAnswer: GraphQLResponse = {data: viewerPayload}
const frozenNow = new Date('2026-12-11T09:00:00').getTime()
const tenMinutesMs = 10 * 60_000

let environment: Environment
let answer: (response: GraphQLResponse) => void
let sentVariables: unknown[]
let container: HTMLElement
let root: Root
let consoleError: jest.SpyInstance
let now: number

const renderPane = () =>
  act(() =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <WhatsNewPaneRoot whatsNewEntryId={darkModeEntry.id} />
      </RelayEnvironmentProvider>
    )
  )

const shownEntryId = () =>
  container.querySelector('[data-whats-new-pane]')?.getAttribute('data-whats-new-pane') ?? null
const startWhatsNew = () =>
  mockQueryRefs.start(whatsNewPaneQuery, {}, {fetchPolicy: 'store-and-network'})

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  jest.useFakeTimers()
  now = frozenNow
  jest.spyOn(Date, 'now').mockImplementation(() => now)
  const handAnswered = createHandAnsweredEnvironment({})
  environment = Object.assign(handAnswered.environment, {retries: new Set<() => void>()})
  answer = handAnswered.answer
  sentVariables = handAnswered.sentVariables
  mockQueryRefs = createQueryRefs(environment, new Set())
  mockLoaderRenderCount = 0
  mockShownQueryRefs.length = 0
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

test('with the data already in the store the pane renders on its first render, with no loader', () => {
  environment.commitPayload(createOperationDescriptor(whatsNewPaneQuery, {}), viewerPayload)
  renderPane()
  expect(mockLoaderRenderCount).toBe(0)
  expect(shownEntryId()).toBe(darkModeEntry.id)
})

test('a target whose query is already loading joins it instead of sending another', async () => {
  const preloadedQueryRef = startWhatsNew()
  renderPane()
  expect(sentVariables).toHaveLength(1)
  expect(shownEntryId()).toBeNull()
  await act(async () => answer(viewerAnswer))
  expect(shownEntryId()).toBe(darkModeEntry.id)
  expect(mockShownQueryRefs.length).toBeGreaterThan(0)
  expect(mockShownQueryRefs.filter((queryRef) => queryRef !== preloadedQueryRef)).toEqual([])
})

test('a target whose query already answered draws from it again without another request', async () => {
  renderPane()
  await act(async () => answer(viewerAnswer))
  act(() => root.unmount())
  root = createRoot(container)
  renderPane()
  expect(sentVariables).toHaveLength(1)
  expect(shownEntryId()).toBe(darkModeEntry.id)
})

test('the reference is leased while mounted and released on unmount', async () => {
  renderPane()
  await act(async () => answer(viewerAnswer))
  const queryRef = startWhatsNew()
  now += tenMinutesMs
  mockQueryRefs.sweep()
  expect(queryRef.isDisposed).toBe(false)
  act(() => root.unmount())
  now += tenMinutesMs
  mockQueryRefs.sweep()
  expect(queryRef.isDisposed).toBe(true)
  root = createRoot(container)
})
