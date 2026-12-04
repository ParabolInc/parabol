import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationsPickPrompt from '../NotificationsPickPrompt'

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => root.render(<NotificationsPickPrompt />))
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

test('asks the viewer to pick a notification, with nothing to click', () => {
  expect(container.textContent).toBe('Pick a notification on the left to see it here.')
  expect(container.querySelectorAll('a, button')).toHaveLength(0)
})

test('uses the caught-up pane’s centred layout and decorative illustration', () => {
  const prompt = container.firstElementChild!
  expect(prompt.className).toBe('m-auto flex min-h-0 flex-col px-6 py-3 items-center text-center')
  const illustration = prompt.querySelector('img')!
  expect(illustration.getAttribute('alt')).toBe('')
  expect(illustration.className).toContain('dark:brightness-[.94]')
})
