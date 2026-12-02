import {RouterProvider} from '@tanstack/react-router'
import {Window} from 'happy-dom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import SupportInboxSearch from '../SupportInboxSearch'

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

test('Back onto an earlier search shows it in the box and leaves the URL alone', async () => {
  const router = createTestRouter({
    routes: {'/admin/support': <SupportInboxSearch />},
    initialEntry: '/admin/support?q=acme'
  })
  router.history.push('/admin/support?q=beta')
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await wait(10)
  })
  const searchBox = container.querySelector('input')!
  expect(searchBox.value).toBe('beta')

  await act(async () => {
    router.history.back()
    await wait(600)
  })
  expect(router.state.location.search).toEqual({q: 'acme'})
  expect(searchBox.value).toBe('acme')
})
