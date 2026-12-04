import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {DashSidebar_viewer$key} from '../../../__generated__/DashSidebar_viewer.graphql'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import getAccessibleText from '../../../utils/__tests__/getAccessibleText'
import sleep from '../../../utils/sleep'
import DashSidebar from '../DashSidebar'

let mockViewer: object | null
let mockIsNotificationsEnabled: boolean

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockViewer
}))
jest.mock('../../../hooks/useIsNotificationsEnabled', () => ({
  __esModule: true,
  default: () => mockIsNotificationsEnabled
}))
jest.mock('../../../hooks/useIsActivitiesEnabled', () => ({
  __esModule: true,
  default: () => true
}))
jest.mock('../../../hooks/useFeatureLaunch', () => ({
  __esModule: true,
  default: () => ['off', jest.fn()]
}))
jest.mock('../../../modules/search/SearchDialog', () => ({
  SearchDialog: () => <a href='/search'>Search</a>
}))
jest.mock('../../DashNavList/DashNavList', () => ({__esModule: true, default: () => null}))
jest.mock('../../SideBarStartMeetingButton', () => ({__esModule: true, default: () => null}))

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

const renderNavItemTexts = async (
  isNotificationsEnabled: boolean,
  unreadNotificationCount: number | null = 0
) => {
  mockIsNotificationsEnabled = isNotificationsEnabled
  mockViewer =
    unreadNotificationCount === null
      ? null
      : {unreadNotificationCount, lastMetAt: null, organizations: []}
  const router = createTestRouter({
    routes: {
      '/meetings': <DashSidebar isOpen viewerRef={{} as unknown as DashSidebar_viewer$key} />
    },
    initialEntry: '/meetings'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return Array.from(container.querySelectorAll('nav a')).map((link) => getAccessibleText(link))
}

test('flagged people get Notifications after Activities, with the count the server sends', async () => {
  expect(await renderNavItemTexts(true, 7)).toEqual([
    'Activities',
    'Notifications 7 unread',
    'Search',
    'History',
    'Tasks',
    'Reports',
    'Add a Team'
  ])
})

test('flagged people with nothing unread get Notifications without a count', async () => {
  expect(await renderNavItemTexts(true, 0)).toEqual([
    'Activities',
    'Notifications',
    'Search',
    'History',
    'Tasks',
    'Reports',
    'Add a Team'
  ])
})

test('while the viewer loads, flagged people get Notifications without a count', async () => {
  expect(await renderNavItemTexts(true, null)).toEqual([
    'Activities',
    'Notifications',
    'Search',
    'History',
    'Tasks',
    'Reports',
    'Add a Team'
  ])
})

test('unflagged people see today’s nav', async () => {
  expect(await renderNavItemTexts(false, 7)).toEqual([
    'Activities',
    'Search',
    'History',
    'Tasks',
    'Reports',
    'Add a Team'
  ])
})
