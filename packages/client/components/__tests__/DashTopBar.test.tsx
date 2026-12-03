import '../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {DashTopBar_query$key} from '../../__generated__/DashTopBar_query.graphql'
import {createTestRouter, destroyTestRouters} from '../../routing/__tests__/testRouter'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../utils/sleep'
import DashTopBar from '../DashTopBar'

let mockQuery: object | null
let mockIsNotificationsEnabled: boolean

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockQuery
}))
jest.mock('../../hooks/useIsNotificationsEnabled', () => ({
  __esModule: true,
  default: () => mockIsNotificationsEnabled
}))
jest.mock('../../hooks/useFeatureLaunch', () => ({
  __esModule: true,
  default: () => ['off', jest.fn()]
}))
jest.mock('../TopBarNotifications', () => ({
  __esModule: true,
  default: () => <button type='button'>Bell</button>
}))
jest.mock('../PinnedSnackbarNotifications', () => ({
  __esModule: true,
  default: () => <div>Pinned notifications</div>
}))
jest.mock('../TopBarSearch', () => ({__esModule: true, default: () => null}))
jest.mock('../TopBarAvatar', () => ({__esModule: true, default: () => null}))
jest.mock('../TopBarHelp', () => ({__esModule: true, default: () => null}))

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

const renderTopBar = async (
  isNotificationsEnabled: boolean,
  isViewerLoaded: boolean,
  initialEntry = '/meetings'
) => {
  mockIsNotificationsEnabled = isNotificationsEnabled
  mockQuery = isViewerLoaded ? {viewer: {picture: '', lastMetAt: null}} : null
  const topBar = (
    <DashTopBar toggle={jest.fn()} isSidebarOpen queryRef={{} as unknown as DashTopBar_query$key} />
  )
  const router = createTestRouter({
    routes: {'/meetings': topBar, '/me/tasks': topBar, '/notifications': topBar},
    initialEntry
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return router
}

test('unflagged people see the bell beside the pinned notifications', async () => {
  await renderTopBar(false, true)
  expect(container.textContent).toContain('Bell')
  expect(container.textContent).toContain('Pinned notifications')
})

test('flagged people lose the bell and keep the pinned notifications', async () => {
  await renderTopBar(true, true)
  expect(container.textContent).not.toContain('Bell')
  expect(container.textContent).toContain('Pinned notifications')
})

test('while the viewer loads, unflagged people see the placeholder bell', async () => {
  await renderTopBar(false, false)
  expect(container.querySelector('button[aria-label="Notifications"]')).not.toBeNull()
})

test('while the viewer loads, flagged people see no bell at all', async () => {
  await renderTopBar(true, false)
  expect(container.querySelector('button[aria-label="Notifications"]')).toBeNull()
})

test('a flagged person who follows the digest link lands on the Notifications page', async () => {
  const router = await renderTopBar(true, true, '/me/tasks?openNotifs=1&utm_medium=email')
  expect(router.state.location.pathname).toBe('/notifications')
  expect(router.state.location.searchStr).toBe('')
})

test('while the viewer loads, the digest link stays where it is', async () => {
  const router = await renderTopBar(true, false, '/me/tasks?openNotifs=1')
  expect(router.state.location.pathname).toBe('/me/tasks')
})

test('an unflagged person who follows the digest link stays on the page, where the bell opens', async () => {
  const router = await renderTopBar(false, true, '/me/tasks?openNotifs=1')
  expect(router.state.location.pathname).toBe('/me/tasks')
  expect(router.state.location.searchStr).toBe('?openNotifs=1')
  expect(container.textContent).toContain('Bell')
})
