import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import {Notifications as NotificationsIcon} from '../../../ui/icons'
import getAccessibleText from '../../../utils/__tests__/getAccessibleText'
import sleep from '../../../utils/sleep'
import LeftDashNavItem from '../LeftDashNavItem'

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

const renderNavItem = async (count?: {value: number; label: string}) => {
  const router = createTestRouter({
    routes: {
      '/meetings': (
        <LeftDashNavItem
          Icon={NotificationsIcon}
          href='/notifications'
          label='Notifications'
          count={count}
        />
      ),
      '/notifications': null
    },
    initialEntry: '/meetings'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return container.querySelector('a')!
}

const getBadge = (link: HTMLElement) => link.querySelector('div[aria-hidden="true"]')

test('draws the count after the label', async () => {
  const link = await renderNavItem({value: 3, label: '3 unread'})
  expect(getAccessibleText(link)).toBe('Notifications 3 unread')
  const badge = getBadge(link)!
  expect(badge.textContent).toBe('3')
  expect(badge.className).toContain('bg-surface-selected')
  expect(badge.className).not.toContain('bg-tomato-500')
  expect(link.lastElementChild!.contains(badge)).toBe(true)
  expect(link.lastElementChild!.tagName).toBe('DIV')
})

test('a count above 99 reads 99+ on screen and the full number to screen readers', async () => {
  const link = await renderNavItem({value: 120, label: '120 unread'})
  expect(getBadge(link)!.textContent).toBe('99+')
  expect(link.querySelector('.sr-only')!.textContent).toBe(' 120 unread')
})

test('a count of zero draws nothing', async () => {
  const link = await renderNavItem({value: 0, label: '0 unread'})
  expect(getBadge(link)).toBeNull()
  expect(link.querySelector('.sr-only')).toBeNull()
  expect(link.textContent).toBe('Notifications')
})

test('without a count the item is drawn as before', async () => {
  const link = await renderNavItem()
  expect(getBadge(link)).toBeNull()
  expect(link.querySelector('.sr-only')).toBeNull()
  expect(link.textContent).toBe('Notifications')
})
