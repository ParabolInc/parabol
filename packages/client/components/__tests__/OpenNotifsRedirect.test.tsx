import '../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../routing/__tests__/testRouter'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../utils/sleep'
import OpenNotifsRedirect from '../OpenNotifsRedirect'

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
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

const renderAt = async (initialEntry: string) => {
  const router = createTestRouter({
    routes: {
      '/me/tasks': <OpenNotifsRedirect />,
      '/me/organizations/$orgId': <OpenNotifsRedirect />,
      '/notifications': <div>Notifications page</div>
    },
    initialEntry
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return router
}

test('the digest link lands on the Notifications page, replacing the link in history', async () => {
  const router = await renderAt('/me/tasks?openNotifs=1&utm_source=notification%20email')
  expect(router.state.location.pathname).toBe('/notifications')
  expect(router.state.location.searchStr).toBe('')
  expect(router.history.length).toBe(1)
  expect(container.textContent).toBe('Notifications page')
})

test('a link to Tasks without openNotifs stays on Tasks', async () => {
  const router = await renderAt('/me/tasks?utm_source=notification%20email')
  expect(router.state.location.pathname).toBe('/me/tasks')
})

test('a link that opens its own page keeps that page', async () => {
  const router = await renderAt('/me/organizations/org1?openNotifs=1&utm_medium=email')
  expect(router.state.location.pathname).toBe('/me/organizations/org1')
  expect(router.state.location.searchStr).toContain('openNotifs=1')
})
