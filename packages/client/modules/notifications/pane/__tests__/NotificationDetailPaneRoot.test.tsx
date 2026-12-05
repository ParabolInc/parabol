import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import centredPaneMessageClassName from '../centredPaneMessageClassName'
import NotificationDetailPaneRoot from '../NotificationDetailPaneRoot'

const mockPane = {state: 'shown' as 'shown' | 'loading' | 'failed', burst: undefined as unknown}
let mockQueryRef: object | null

jest.mock('../../../../hooks/useQueryLoaderNow', () => ({
  __esModule: true,
  default: () => mockQueryRef
}))
jest.mock('../../../../utils/relay/renderLoader', () => ({
  Loader: () => <div data-loader='' />
}))
jest.mock('../../../../components/ErrorBoundary', () => ({
  __esModule: true,
  default: ({fallback, children}: {fallback: (error: Error) => ReactNode; children: ReactNode}) =>
    mockPane.state === 'failed' ? fallback(new Error('Could not load')) : children
}))
jest.mock('../NotificationDetailPane', () => ({
  __esModule: true,
  default: ({burst}: {burst: unknown}) => {
    if (mockPane.state === 'loading') throw new Promise(() => {})
    mockPane.burst = burst
    return <h2>The shown pane</h2>
  }
}))

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockPane.state = 'shown'
  mockQueryRef = {}
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const designAndOps = {
  notificationIds: ['k1', 'k2'],
  unreadIds: ['k2'],
  teamNames: ['Design', 'Ops']
}

const renderRoot = (burst: typeof designAndOps | null = null) => {
  act(() => root.render(<NotificationDetailPaneRoot notificationId='n1' burst={burst} />))
}

const expectCentredLoader = () => {
  expect(container.childElementCount).toBe(1)
  const wrapper = container.firstElementChild!
  expect(wrapper.className).toBe(centredPaneMessageClassName)
  expect(wrapper.querySelector('[data-loader]')).not.toBeNull()
}

test('centres the loader with the hint before the query starts', () => {
  mockQueryRef = null
  renderRoot()
  expectCentredLoader()
})

test('centres the loader with the hint while the pane loads', () => {
  mockPane.state = 'loading'
  renderRoot()
  expectCentredLoader()
})

test('draws the shown pane without a wrapper', () => {
  renderRoot()
  expect(container.firstElementChild!.tagName).toBe('H2')
})

test('hands the selected burst to the pane', () => {
  renderRoot(designAndOps)
  expect(mockPane.burst).toBe(designAndOps)
})

test('draws a failed load’s message with only the frame’s padding', () => {
  mockPane.state = 'failed'
  renderRoot()
  const errorMessage = container.firstElementChild!
  expect(errorMessage.textContent).toBe('Could not load')
  expect(errorMessage.className).toBe('text-center font-semibold text-[14px] text-fg-error')
})
