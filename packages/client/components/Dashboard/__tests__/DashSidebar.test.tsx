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

const renderNavLinks = async (
  isNotificationsEnabled: boolean,
  unreadNotificationCount: number | null = 0,
  path = '/meetings'
) => {
  mockIsNotificationsEnabled = isNotificationsEnabled
  mockViewer =
    unreadNotificationCount === null
      ? null
      : {unreadNotificationCount, lastMetAt: null, organizations: []}
  const router = createTestRouter({
    routes: {
      [path]: <DashSidebar isOpen viewerRef={{} as unknown as DashSidebar_viewer$key} />
    },
    initialEntry: path
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return Array.from(container.querySelectorAll('nav a'))
}

const renderNavItemTexts = async (
  isNotificationsEnabled: boolean,
  unreadNotificationCount: number | null = 0
) =>
  (await renderNavLinks(isNotificationsEnabled, unreadNotificationCount)).map((link) =>
    getAccessibleText(link)
  )

test('flagged people get Inbox after Activities, with the count the server sends', async () => {
  expect(await renderNavItemTexts(true, 7)).toEqual([
    'Activities',
    'Inbox 7 unread',
    'Search',
    'Tasks',
    'Reports',
    'Add a Team'
  ])
})

test('flagged people with nothing unread get Inbox without a count', async () => {
  expect(await renderNavItemTexts(true, 0)).toEqual([
    'Activities',
    'Inbox',
    'Search',
    'Tasks',
    'Reports',
    'Add a Team'
  ])
})

test('while the viewer loads, flagged people get Inbox without a count', async () => {
  expect(await renderNavItemTexts(true, null)).toEqual([
    'Activities',
    'Inbox',
    'Search',
    'Tasks',
    'Reports',
    'Add a Team'
  ])
})

test('the Inbox item links to /inbox', async () => {
  const links = await renderNavLinks(true)
  const inboxLink = links.find((link) => getAccessibleText(link) === 'Inbox')!
  expect(inboxLink.getAttribute('href')).toBe('/inbox')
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

test('unflagged people’s History opens their profile', async () => {
  const links = await renderNavLinks(false)
  const historyLink = links.find((link) => getAccessibleText(link) === 'History')!
  expect(historyLink.getAttribute('href')).toBe('/me')
})

test('flagged people have no History item', async () => {
  const links = await renderNavLinks(true)
  expect(links.map((link) => getAccessibleText(link))).not.toContain('History')
  expect(links.map((link) => link.getAttribute('href'))).not.toContain('/me')
})

test('on a My Settings page the nav lists its areas and marks the open one', async () => {
  const links = await renderNavLinks(true, 0, '/me/notifications')
  expect(links.map((link) => getAccessibleText(link))).toEqual([
    'Dashboard',
    'Profile',
    'Integrations',
    'Notifications',
    'Security'
  ])
  const openLinks = links.filter((link) => link.parentElement?.hasAttribute('data-highlighted'))
  expect(openLinks.map((link) => link.getAttribute('href'))).toEqual(['/me/notifications'])
})
