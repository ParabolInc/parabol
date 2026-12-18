import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import centredPaneMessageClassName from '../centredPaneMessageClassName'
import NotificationDetailPaneRoot from '../NotificationDetailPaneRoot'

const mockPane = {state: 'shown' as 'shown' | 'loading' | 'failed'}

jest.mock('../usePaneQueryRef', () => ({
  __esModule: true,
  default: () => ({})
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
  default: () => {
    if (mockPane.state === 'loading') throw new Promise(() => {})
    return <h2>The shown pane</h2>
  }
}))

const designAndOps = {
  notificationIds: ['k1', 'k2'],
  unreadIds: ['k2'],
  teamNames: ['Design', 'Ops']
}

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
  act(() => root.render(<NotificationDetailPaneRoot notificationId='n1' burst={designAndOps} />))
}

test('centres the loader while the pane suspends and shows a failed load’s message', () => {
  mockPane.state = 'loading'
  renderRoot()
  expect(container.childElementCount).toBe(1)
  const wrapper = container.firstElementChild!
  expect(wrapper.className).toBe(centredPaneMessageClassName)
  expect(wrapper.querySelector('[data-loader]')).not.toBeNull()
  mockPane.state = 'failed'
  renderRoot()
  const errorMessage = container.firstElementChild!
  expect(errorMessage.textContent).toBe('Could not load')
  expect(errorMessage.className).toBe('text-center font-semibold text-[14px] text-fg-error')
})
