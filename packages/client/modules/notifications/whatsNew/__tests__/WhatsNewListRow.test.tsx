import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {WhatsNewListRow_whatsNewEntry$key} from '../../../../__generated__/WhatsNewListRow_whatsNewEntry.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import getNotificationRowElementId from '../../getNotificationRowElementId'
import WhatsNewListRow from '../WhatsNewListRow'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))

const now = Date.parse('2026-12-03T12:00:00.000Z')
const threeHoursAgo = '2026-12-03T09:00:00.000Z'
const whatsNewEntryId = 'WhatsNew:fixtureEntry'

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

interface RenderOptions {
  isSelected?: boolean
  replace?: boolean
  createdAt?: string
  list?: 'inbox' | 'history'
  initialSearch?: string
}

const renderRow = async ({
  isSelected = false,
  replace = false,
  createdAt = threeHoursAgo,
  list,
  initialSearch = ''
}: RenderOptions = {}) => {
  const whatsNewEntry = {
    id: whatsNewEntryId,
    title: 'Embed blocks in Pages',
    createdAt
  } as unknown as WhatsNewListRow_whatsNewEntry$key
  const rowElement = (
    <WhatsNewListRow
      whatsNewEntry={whatsNewEntry}
      isSelected={isSelected}
      now={now}
      replace={replace}
      list={list}
    />
  )
  const pagePath = list === 'history' ? '/notifications/history' : '/notifications'
  const router = createTestRouter({
    routes: {[pagePath]: rowElement},
    initialEntry: `${pagePath}${initialSearch}`
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  const row = container.querySelector('a')!
  const metaLine = row.querySelector('.text-fg-secondary')!
  return {router, row, metaLine}
}

test('reads New: and the title, with What’s new as its place', async () => {
  const {row, metaLine} = await renderRow()
  const newLabel = row.querySelector('b')!
  expect(newLabel.textContent).toBe('New:')
  expect(newLabel.parentElement!.textContent).toBe('New: Embed blocks in Pages')
  expect(newLabel.parentElement!.className.split(' ')).toContain('wrap-break-word')
  expect(metaLine.textContent).toBe('3 hours ago · What’s new')
  expect(metaLine.querySelector('.text-accent-strong')).toBeNull()
})

test('shows the sparkle avatar, hidden from assistive technology', async () => {
  const {row} = await renderRow()
  const avatar = row.querySelector('[aria-hidden="true"]')!
  expect(avatar.className).toContain('bg-grape-500')
  expect(avatar.querySelector('svg')).not.toBeNull()
})

test('an Inbox row keeps the dot column, empty and without unread text', async () => {
  const {row} = await renderRow()
  expect(row.textContent).not.toContain('Unread')
  expect(row.querySelector('.bg-rose-500')).toBeNull()
  expect(row.lastElementChild!.className).toContain('size-2')
})

test('in History the time is the date', async () => {
  const {metaLine} = await renderRow({createdAt: '2026-11-22T10:00:00', list: 'history'})
  expect(metaLine.textContent).toBe('Nov 22 · What’s new')
})

test('in History a row from today reads its time as Inbox does', async () => {
  const {metaLine} = await renderRow({list: 'history'})
  expect(metaLine.textContent).toBe('3 hours ago · What’s new')
})

test('a History row has no dot column', async () => {
  const {row} = await renderRow({list: 'history'})
  expect(row.querySelector('.size-2')).toBeNull()
})

test('links with whatsNew to its own list and clears the other selections', async () => {
  const {router, row} = await renderRow({initialSearch: '?notification=notification1&meeting=m1'})
  expect(router.state.location.search).toEqual({notification: 'notification1', meeting: 'm1'})
  await act(async () => {
    row.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/notifications')
  expect(router.state.location.search).toEqual({whatsNew: whatsNewEntryId})
})

test('a History row links to its selection in History', async () => {
  const {router, row} = await renderRow({list: 'history', initialSearch: '?meeting=m1'})
  expect(row.getAttribute('href')).toContain('/notifications/history?')
  await act(async () => {
    row.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/notifications/history')
  expect(router.state.location.search).toEqual({whatsNew: whatsNewEntryId})
})

test('selecting a row adds a history entry', async () => {
  const {router, row} = await renderRow({replace: false})
  await act(async () => {
    row.click()
    await sleep(10)
  })
  expect(router.history.length).toBe(2)
})

test('selecting a row replaces the current history entry when asked', async () => {
  const {router, row} = await renderRow({replace: true})
  await act(async () => {
    row.click()
    await sleep(10)
  })
  expect(router.history.length).toBe(1)
})

test('a selected row is picked and current', async () => {
  const {row} = await renderRow({isSelected: true})
  expect(row.getAttribute('aria-current')).toBe('page')
  expect(row.className).toContain('bg-surface-row-picked')
  expect(row.className).not.toContain('hover:bg-surface-hover')
})

test('another row is not current or picked, and answers a hover', async () => {
  const {row} = await renderRow({isSelected: false})
  expect(row.getAttribute('aria-current')).toBeNull()
  expect(row.className).not.toContain('bg-surface-row-picked')
  expect(row.className).toContain('hover:bg-surface-hover')
})

test('its element id is the notification row id', async () => {
  const {row} = await renderRow()
  expect(row.id).toBe(getNotificationRowElementId(whatsNewEntryId))
})

test('the row has one interactive element, its link', async () => {
  await renderRow()
  expect(container.querySelectorAll('a')).toHaveLength(1)
  expect(container.querySelectorAll('button, [role=button]')).toHaveLength(0)
})
