import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, createRef} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationPaneNotFound from '../NotificationPaneNotFound'

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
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
    consoleError.mockRestore()
  }
})

test('without a focus ref the message stays out of the tab order', () => {
  act(() => root.render(<NotificationPaneNotFound />))
  const message = container.firstElementChild!
  expect(message.textContent).toBe('That notification was not found.')
  expect(message.hasAttribute('tabindex')).toBe(false)
  expect(message.className).toBe('my-auto empty:my-0 md:mb-0')
})

test('with a focus ref the message can take focus, without an outline', () => {
  const focusRef = createRef<HTMLDivElement>()
  act(() => root.render(<NotificationPaneNotFound message='Gone.' focusRef={focusRef} />))
  const message = container.firstElementChild!
  expect(focusRef.current).toBe(message)
  expect(message.textContent).toBe('Gone.')
  expect(message.getAttribute('tabindex')).toBe('-1')
  expect(message.className).toBe('my-auto empty:my-0 md:mb-0 outline-none')
})
