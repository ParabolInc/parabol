import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import centredPaneMessageClassName from '../../pane/centredPaneMessageClassName'
import PastMeetingPaneRoot from '../PastMeetingPaneRoot'

const mockPane = {state: 'shown' as 'shown' | 'loading' | 'failed'}
const mockUseQueryLoaderNow = jest.fn()
let mockQueryRef: object | null

jest.mock('../../../../hooks/useQueryLoaderNow', () => ({
  __esModule: true,
  default: (...args: unknown[]) => {
    mockUseQueryLoaderNow(...args)
    return mockQueryRef
  }
}))
jest.mock('../../../../utils/relay/renderLoader', () => ({
  Loader: () => <div data-loader='' />
}))
jest.mock('../../../../components/ErrorBoundary', () => ({
  __esModule: true,
  default: ({fallback, children}: {fallback: (error: Error) => ReactNode; children: ReactNode}) =>
    mockPane.state === 'failed' ? fallback(new Error('Could not load')) : children
}))
jest.mock('../PastMeetingPane', () => ({
  __esModule: true,
  default: ({queryRef}: {queryRef: object}) => {
    if (mockPane.state === 'loading') throw new Promise(() => {})
    return <h2>{queryRef === mockQueryRef ? 'The shown pane' : 'Another query'}</h2>
  }
}))

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  mockPane.state = 'shown'
  mockQueryRef = {}
  mockUseQueryLoaderNow.mockClear()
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
    consoleError.mockRestore()
  }
})

const renderRoot = () => {
  act(() => root.render(<PastMeetingPaneRoot timelineEventId='e1' />))
}

const expectCentredLoader = () => {
  expect(container.childElementCount).toBe(1)
  const wrapper = container.firstElementChild!
  expect(wrapper.className).toBe(centredPaneMessageClassName)
  expect(wrapper.querySelector('[data-loader]')).not.toBeNull()
}

test('loads the event by its id from the store and the network', () => {
  renderRoot()
  const [, variables, fetchPolicy] = mockUseQueryLoaderNow.mock.calls[0]!
  expect(variables).toEqual({timelineEventId: 'e1'})
  expect(fetchPolicy).toBe('store-and-network')
})

test('centres the loader before the query starts', () => {
  mockQueryRef = null
  renderRoot()
  expectCentredLoader()
})

test('centres the loader while the pane loads', () => {
  mockPane.state = 'loading'
  renderRoot()
  expectCentredLoader()
})

test('draws the shown pane from the loaded query, without a wrapper', () => {
  renderRoot()
  const pane = container.firstElementChild!
  expect(pane.tagName).toBe('H2')
  expect(pane.textContent).toBe('The shown pane')
})

test('draws a failed load’s message with only the frame’s padding', () => {
  mockPane.state = 'failed'
  renderRoot()
  const errorMessage = container.firstElementChild!
  expect(errorMessage.textContent).toBe('Could not load')
  expect(errorMessage.className).toBe('text-center font-semibold text-[14px] text-fg-error')
})
