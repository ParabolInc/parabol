import {RouterProvider} from '@tanstack/react-router'
import {Window} from 'happy-dom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import StaffBackToInboxLink from '../StaffBackToInboxLink'

const happyWindow = new Window({url: 'https://parabol.test/'})
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {
    window: happyWindow,
    document: happyWindow.document,
    self: happyWindow,
    IS_REACT_ACT_ENVIRONMENT: true
  })
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

test('the way back reads Back to Inbox beside an arrow, and keeps the search it left', async () => {
  const router = createTestRouter({
    routes: {
      '/admin/support': <div />,
      '/admin/support/$threadId': <StaffBackToInboxLink />
    },
    initialEntry: '/admin/support/supportThread:abc?filter=resolved&q=acme'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await wait(10)
  })
  const link = container.querySelector('a')!
  expect(link.textContent).toBe('Back to Inbox')
  expect(link.getAttribute('href')).toBe('/admin/support?filter=resolved&q=acme')
  const arrow = link.querySelector('svg')!
  expect(arrow.getAttribute('aria-hidden')).toBe('true')
})
