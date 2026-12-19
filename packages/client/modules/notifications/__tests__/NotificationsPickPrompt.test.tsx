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

test('draws a decorative illustration', () => {
  expect(container.querySelector('img')!.getAttribute('alt')).toBe('')
})
