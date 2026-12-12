import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import centredPaneMessageClassName from '../../pane/centredPaneMessageClassName'
import WhatsNewPaneRoot from '../WhatsNewPaneRoot'

const mockPane = {state: 'shown' as 'shown' | 'loading' | 'failed', whatsNewEntryId: ''}
const mockPaneQueryRef = {}
const mockUsePaneQueryRef = jest.fn()

jest.mock('../../pane/usePaneQueryRef', () => ({
  __esModule: true,
  default: (...args: unknown[]) => {
    mockUsePaneQueryRef(...args)
    return mockPaneQueryRef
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
jest.mock('../WhatsNewSelectedEntryPane', () => ({
  __esModule: true,
  default: ({queryRef, whatsNewEntryId}: {queryRef: object; whatsNewEntryId: string}) => {
    if (mockPane.state === 'loading') throw new Promise(() => {})
    mockPane.whatsNewEntryId = whatsNewEntryId
    return <h2>{queryRef === mockPaneQueryRef ? 'The shown pane' : 'Another query'}</h2>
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
  mockUsePaneQueryRef.mockClear()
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
  act(() => root.render(<WhatsNewPaneRoot whatsNewEntryId='WhatsNew:darkMode' />))
}

test('asks for its own target’s query', () => {
  renderRoot()
  expect(mockUsePaneQueryRef).toHaveBeenCalledWith({kind: 'whatsNew', id: 'WhatsNew:darkMode'})
  const pane = container.firstElementChild!
  expect(pane.tagName).toBe('H2')
  expect(pane.textContent).toBe('The shown pane')
  expect(mockPane.whatsNewEntryId).toBe('WhatsNew:darkMode')
})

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
