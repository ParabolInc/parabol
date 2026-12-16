import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {MobileDashSidebar_viewer$key} from '../../../__generated__/MobileDashSidebar_viewer.graphql'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import getAccessibleText from '../../../utils/__tests__/getAccessibleText'
import sleep from '../../../utils/sleep'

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
jest.mock('../../DashNavList/DashNavList', () => ({__esModule: true, default: () => null}))
jest.mock('../../StandardHub/StandardHub', () => ({__esModule: true, default: () => null}))

let root: Root
let container: HTMLElement
let MobileDashSidebar: typeof import('../MobileDashSidebar').default

beforeAll(async () => {
  Object.assign(globalThis, {self: happyWindow})
  Object.assign(happyWindow, {__ACTION__: {GLOBAL_BANNER_ENABLED: false}})
  MobileDashSidebar = (await import('../MobileDashSidebar')).default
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

const renderSidebar = async (
  isNotificationsEnabled: boolean,
  handleMenuClick: () => void = jest.fn(),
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
      [path]: (
        <MobileDashSidebar
          handleMenuClick={handleMenuClick}
          viewerRef={{} as unknown as MobileDashSidebar_viewer$key}
        />
      ),
      '/notifications': null,
      '/me': null,
      '/me/security': null
    },
    initialEntry: path
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return Array.from(container.querySelectorAll('a'))
}

test('flagged people get Notifications after Activities, with the count the server sends', async () => {
  const links = await renderSidebar(true, jest.fn(), 7)
  expect(links.map((link) => getAccessibleText(link))).toEqual([
    'My Settings',
    'Organizations',
    'Sign Out',
    'Activities',
    'Notifications 7 unread',
    'Tasks',
    'Reports',
    'Add a Team'
  ])
})

test('while the viewer loads, flagged people get Notifications without a count', async () => {
  const links = await renderSidebar(true, jest.fn(), null)
  expect(links.map((link) => getAccessibleText(link))).toEqual([
    'My Settings',
    'Organizations',
    'Sign Out',
    'Activities',
    'Notifications',
    'Tasks',
    'Reports',
    'Add a Team'
  ])
})

test('picking Notifications closes the drawer', async () => {
  const handleMenuClick = jest.fn()
  const links = await renderSidebar(true, handleMenuClick)
  const notificationsLink = links.find((link) => getAccessibleText(link) === 'Notifications')!
  await act(async () => {
    notificationsLink.click()
  })
  expect(handleMenuClick).toHaveBeenCalledTimes(1)
})

test('unflagged people see today’s nav', async () => {
  const links = await renderSidebar(false, jest.fn(), 7)
  expect(links.map((link) => getAccessibleText(link))).toEqual([
    'My Settings',
    'Organizations',
    'Sign Out',
    'Activities',
    'History',
    'Tasks',
    'Reports',
    'Add a Team'
  ])
})

test('unflagged people’s History opens their profile and closes the drawer', async () => {
  const handleMenuClick = jest.fn()
  const links = await renderSidebar(false, handleMenuClick)
  const historyLink = links.find((link) => getAccessibleText(link) === 'History')!
  expect(historyLink.getAttribute('href')).toBe('/me')
  await act(async () => {
    historyLink.click()
  })
  expect(handleMenuClick).toHaveBeenCalledTimes(1)
})

test('flagged people have no History item', async () => {
  const links = await renderSidebar(true)
  expect(links.map((link) => getAccessibleText(link))).not.toContain('History')
  expect(links.map((link) => link.getAttribute('href'))).not.toContain('/me')
})

test('on a My Settings page the drawer lists its areas, and picking one closes it', async () => {
  const handleMenuClick = jest.fn()
  const links = await renderSidebar(true, handleMenuClick, 0, '/me/integrations')
  expect(links.map((link) => getAccessibleText(link))).toEqual([
    'My Settings',
    'Organizations',
    'Sign Out',
    'Dashboard',
    'Profile',
    'Integrations',
    'Notifications',
    'Security'
  ])
  const securityLink = links.find((link) => getAccessibleText(link) === 'Security')!
  expect(securityLink.getAttribute('href')).toBe('/me/security')
  await act(async () => {
    securityLink.click()
  })
  expect(handleMenuClick).toHaveBeenCalledTimes(1)
})

test.each([
  ['/me/profile', 'Profile'],
  ['/me/organizations/$orgId/billing', 'Plans & Billing']
])('on %s the account links stay unmarked, so only %s is marked', async (path, markedLabel) => {
  const links = await renderSidebar(true, jest.fn(), 0, path)
  const markedLinks = links.filter((link) => link.parentElement?.hasAttribute('data-highlighted'))
  expect(markedLinks.map((link) => getAccessibleText(link))).toEqual([markedLabel])
})
