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

test('says the message it is given', async () => {
  await act(async () =>
    root.render(<NotificationsPickPrompt message='Pick anything on the left to see it here.' />)
  )
  expect(container.textContent).toBe('Pick anything on the left to see it here.')
})

test('renders the caught-up pane’s layout with only the prompt', () => {
  expect(container.innerHTML).toBe(
    '<div class="m-auto flex min-h-0 flex-col px-6 py-3 items-center text-center">' +
      '<div class="mx-auto my-[14px] w-40 text-center min-[380px]:w-[260px]">' +
      '<img class="h-auto w-4/5 dark:brightness-[.94]" alt="" src="discussions.png"></div>' +
      '<p class="m-0 max-w-80 text-fg-secondary text-sm leading-5">' +
      'Pick a notification on the left to see it here.</p>' +
      '</div>'
  )
})

test('uses the caught-up pane’s centred layout and decorative illustration', () => {
  const prompt = container.firstElementChild!
  expect(prompt.className).toBe('m-auto flex min-h-0 flex-col px-6 py-3 items-center text-center')
  const illustration = prompt.querySelector('img')!
  expect(illustration.getAttribute('alt')).toBe('')
  expect(illustration.className).toContain('dark:brightness-[.94]')
})
