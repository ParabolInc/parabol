import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {SupportThreadRow_thread$key} from '../../../../__generated__/SupportThreadRow_thread.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import getNotificationRowElementId from '../../getNotificationRowElementId'
import SupportThreadRow from '../SupportThreadRow'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({viewerId: 'user1'})
}))

const now = new Date('2026-12-08T12:00:00').getTime()
const supportThreadId = 'supportThread:open'
const jordan = {name: 'Jordan', isStaff: false}
const maya = {name: 'Maya', isStaff: true}

const openThread = {
  id: supportThreadId,
  status: 'open',
  lastMessageAt: '2026-12-08T11:58:00',
  unreadCount: 2,
  isStaffOnline: false,
  lastMessage: {
    plaintextContent: 'Done. Your trial is extended to Dec 14.',
    author: {userId: null, name: 'Maya', isStaff: true}
  },
  members: [jordan, maya],
  typingAuthors: []
}

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
    destroyTestRouters()
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

interface RenderOptions {
  isSelected?: boolean
  initialSearch?: string
}

const renderRow = async (
  thread: object,
  {isSelected = false, initialSearch = ''}: RenderOptions = {}
) => {
  const rowElement = (
    <SupportThreadRow
      thread={thread as unknown as SupportThreadRow_thread$key}
      isSelected={isSelected}
      now={now}
      replace
    />
  )
  const router = createTestRouter({
    routes: {'/notifications': rowElement},
    initialEntry: `/notifications${initialSearch}`
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  const row = container.querySelector('a')!
  const [avatarFrame, body, side] = Array.from(row.children)
  const [topLine, snippet] = Array.from(body!.children)
  return {router, row, avatarFrame: avatarFrame!, topLine: topLine!, snippet, side: side!}
}

test('reads Maya · Parabol Support, Open, the last message, the time and 2 with 2 unread messages', async () => {
  const {row, topLine, snippet, side} = await renderRow(openThread)
  const [title, statusWord] = Array.from(topLine.children)
  expect(title!.textContent).toBe('Maya · Parabol Support')
  expect(statusWord!.textContent).toBe('Open')
  expect(snippet!.textContent).toBe('Done. Your trial is extended to Dec 14.')
  expect(snippet!.className).toContain('truncate')
  expect(side.textContent).toBe('2 minutes ago22 unread messages')
  const badge = side.querySelector('[aria-hidden]')!
  expect(badge.textContent).toBe('2')
  expect(badge.className).toContain('bg-surface-selected')
  expect(badge.className).toContain('text-fg-selected')
  expect(side.querySelector('.sr-only')!.textContent).toBe('2 unread messages')
  expect(row.textContent).toBe(
    'Maya · Parabol SupportOpenDone. Your trial is extended to Dec 14.2 minutes ago22 unread messages'
  )
})

test('starts the last message with You: when the viewer wrote it', async () => {
  const {snippet} = await renderRow({
    ...openThread,
    lastMessage: {
      plaintextContent: 'Thanks, that works.',
      author: {userId: 'user1', name: 'Jordan', isStaff: false}
    }
  })
  expect(snippet!.textContent).toBe('You: Thanks, that works.')
})

test('starts the last message with a teammate’s name when they wrote it', async () => {
  const {snippet} = await renderRow({
    ...openThread,
    lastMessage: {
      plaintextContent: 'Can we get 2 more weeks?',
      author: {userId: 'user2', name: 'Ana Lopez', isStaff: false}
    }
  })
  expect(snippet!.textContent).toBe('Ana Lopez: Can we get 2 more weeks?')
})

test('leaves a staff message without a prefix', async () => {
  const {snippet} = await renderRow(openThread)
  expect(snippet!.textContent).toBe('Done. Your trial is extended to Dec 14.')
})

test('one unread message reads 1 unread message, and none shows no count', async () => {
  const {side} = await renderRow({...openThread, unreadCount: 1})
  expect(side.querySelector('.sr-only')!.textContent).toBe('1 unread message')
  await act(async () => root.unmount())
  root = createRoot(container)
  const {side: seenSide} = await renderRow({...openThread, unreadCount: 0})
  expect(seenSide.textContent).toBe('2 minutes ago')
})

test('Parabol Support with no staff yet', async () => {
  const {topLine} = await renderRow({
    ...openThread,
    members: [jordan],
    lastMessage: {
      plaintextContent: 'Can we get 2 more weeks?',
      author: {userId: 'user2', name: 'Ana Lopez', isStaff: false}
    }
  })
  expect(topLine.firstElementChild!.textContent).toBe('Parabol Support')
})

test('Resolved as plain text', async () => {
  const {topLine} = await renderRow({...openThread, status: 'resolved', unreadCount: 1})
  const statusWord = topLine.lastElementChild!
  expect(statusWord.textContent).toBe('Resolved')
  expect(statusWord.className).toContain('text-fg-secondary')
  expect(statusWord.className).not.toMatch(/bg-|accent|font-semibold/)
  expect(statusWord.querySelector('svg')).toBeNull()
})

test('the online dot only while online, labelled Maya is online', async () => {
  const {avatarFrame} = await renderRow(openThread)
  expect(avatarFrame.querySelector('[role=img]')).toBeNull()
  await act(async () => root.unmount())
  root = createRoot(container)
  const {avatarFrame: onlineAvatarFrame} = await renderRow({...openThread, isStaffOnline: true})
  const onlineDot = onlineAvatarFrame.querySelector('[role=img]')!
  expect(onlineDot.getAttribute('aria-label')).toBe('Maya is online')
  expect(onlineDot.getAttribute('aria-hidden')).toBeNull()
  expect(onlineDot.className).toContain('bg-grass-700')
  await act(async () => root.unmount())
  root = createRoot(container)
  const {avatarFrame: typingAvatarFrame} = await renderRow({
    ...openThread,
    typingAuthors: [{isStaff: true}]
  })
  expect(typingAvatarFrame.querySelector('[role=img]')!.getAttribute('aria-label')).toBe(
    'Maya is online'
  )
})

test('no dot while no staff member is in the conversation', async () => {
  const {avatarFrame} = await renderRow({...openThread, members: [jordan], isStaffOnline: true})
  expect(avatarFrame.querySelector('[role=img]')).toBeNull()
})

test('is the row element for its id and marks itself current when selected', async () => {
  const {row} = await renderRow(openThread, {isSelected: true})
  expect(row.id).toBe(getNotificationRowElementId(supportThreadId))
  expect(row.getAttribute('aria-current')).toBe('page')
})

test('selecting it writes supportThread in Inbox and clears the other selections', async () => {
  const {router, row} = await renderRow(openThread, {
    initialSearch: '?notification=n1&whatsNew=w1&q=trial'
  })
  await act(async () => {
    row.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/notifications')
  expect(router.state.location.search).toEqual({q: 'trial', supportThread: supportThreadId})
})
