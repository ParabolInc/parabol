import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import NotificationPageExcerptRoot from '../NotificationPageExcerptRoot'

const mockExcerpt = {state: 'shown' as 'shown' | 'loading' | 'failed'}
const mockLoadExcerptQuery = jest.fn((..._args: unknown[]): object | null => null)

jest.mock('../../../../hooks/useQueryLoaderNow', () => ({
  __esModule: true,
  default: (...args: unknown[]) => mockLoadExcerptQuery(...args)
}))
jest.mock('../../../../components/ErrorBoundary', () => ({
  __esModule: true,
  default: ({fallback, children}: {fallback: (error: Error) => ReactNode; children: ReactNode}) =>
    mockExcerpt.state === 'failed' ? fallback(new Error('Could not load')) : children
}))
jest.mock('../NotificationPageExcerpt', () => ({
  __esModule: true,
  default: () => {
    if (mockExcerpt.state === 'loading') throw new Promise(() => {})
    return <p>Goals for Q4: ship it.</p>
  }
}))

const excerptSpace = '<div class="mt-2 h-[22px]"></div>'

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockExcerpt.state = 'shown'
  mockLoadExcerptQuery.mockReset()
  mockLoadExcerptQuery.mockReturnValue({})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const renderRoot = async () => {
  await act(async () => {
    root.render(<NotificationPageExcerptRoot notificationId='VTsGNk6IAE' />)
    await sleep(10)
  })
}

test("holds one line of the excerpt's space until the query starts", async () => {
  mockLoadExcerptQuery.mockReturnValue(null)
  await renderRoot()
  expect(mockLoadExcerptQuery).toHaveBeenCalledWith(
    expect.anything(),
    {notificationId: 'VTsGNk6IAE'},
    'store-and-network'
  )
  expect(container.innerHTML).toBe(excerptSpace)
})

test('holds the space while the excerpt loads, then shows it', async () => {
  mockExcerpt.state = 'loading'
  await renderRoot()
  expect(container.innerHTML).toBe(excerptSpace)
  mockExcerpt.state = 'shown'
  act(() => root.unmount())
  root = createRoot(container)
  await renderRoot()
  expect(container.textContent).toBe('Goals for Q4: ship it.')
})

test('draws nothing when the excerpt fails', async () => {
  mockExcerpt.state = 'failed'
  await renderRoot()
  expect(container.innerHTML).toBe('')
})
