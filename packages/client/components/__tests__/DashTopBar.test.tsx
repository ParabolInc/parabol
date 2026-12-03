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

const renderTopBar = async (isNotificationsEnabled: boolean, isViewerLoaded: boolean) => {
  mockIsNotificationsEnabled = isNotificationsEnabled
  mockQuery = isViewerLoaded ? {viewer: {picture: '', lastMetAt: null}} : null
  const router = createTestRouter({
    routes: {
      '/meetings': (
        <DashTopBar
          toggle={jest.fn()}
          isSidebarOpen
          queryRef={{} as unknown as DashTopBar_query$key}
        />
      )
    },
    initialEntry: '/meetings'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return container.textContent
}

test('unflagged people see the bell beside the pinned notifications', async () => {
  const text = await renderTopBar(false, true)
  expect(text).toContain('Bell')
  expect(text).toContain('Pinned notifications')
})

test('flagged people lose the bell and keep the pinned notifications', async () => {
  const text = await renderTopBar(true, true)
  expect(text).not.toContain('Bell')
  expect(text).toContain('Pinned notifications')
})

test('while the viewer loads, unflagged people see the placeholder bell', async () => {
  await renderTopBar(false, false)
  expect(container.querySelector('button[aria-label="Notifications"]')).not.toBeNull()
})

test('while the viewer loads, flagged people see no bell at all', async () => {
  await renderTopBar(true, false)
  expect(container.querySelector('button[aria-label="Notifications"]')).toBeNull()
})
