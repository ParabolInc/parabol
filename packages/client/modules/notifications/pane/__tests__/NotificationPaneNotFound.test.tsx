import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationPaneNotFound from '../NotificationPaneNotFound'

const mockBreakpoint = {isWide: true}

jest.mock('../../../../hooks/useBreakpoint', () => ({
  __esModule: true,
  default: () => mockBreakpoint.isWide
}))

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  mockBreakpoint.isWide = true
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

test('on a narrow mount the message takes focus, without an outline', () => {
  mockBreakpoint.isWide = false
  act(() => root.render(<NotificationPaneNotFound />))
  const message = container.firstElementChild!
  expect(message.textContent).toBe('That notification was not found.')
  expect(message.getAttribute('tabindex')).toBe('-1')
  expect(message.className).toBe('my-auto empty:my-0 md:mb-0 outline-none')
  expect(document.activeElement).toBe(message)
})

test('on a wide mount the message leaves focus alone', () => {
  act(() => root.render(<NotificationPaneNotFound message='Gone.' />))
  const message = container.firstElementChild!
  expect(message.textContent).toBe('Gone.')
  expect(message.getAttribute('tabindex')).toBe('-1')
  expect(document.activeElement).toBe(document.body)
})

test('narrowing the window after a wide mount does not pull focus in', () => {
  act(() => root.render(<NotificationPaneNotFound />))
  mockBreakpoint.isWide = false
  act(() => root.render(<NotificationPaneNotFound />))
  expect(document.activeElement).toBe(document.body)
})
