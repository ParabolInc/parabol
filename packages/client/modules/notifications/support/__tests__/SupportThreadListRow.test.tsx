import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {SupportThreadListRow_thread$key} from '../../../../__generated__/SupportThreadListRow_thread.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import getNotificationRowElementId from '../../getNotificationRowElementId'
import SupportThreadListRow from '../SupportThreadListRow'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))

const now = new Date('2026-12-08T12:00:00').getTime()
const supportThreadId = 'supportThread:open'
const jordan = {name: 'Jordan', isStaff: false}
const maya = {name: 'Maya', isStaff: true}
const sam = {name: 'Sam', isStaff: true}

const openThread = {
  id: supportThreadId,
  threadStatus: 'open',
  subject: 'Trial extension',
  lastMessageAt: '2026-12-08T11:58:00',
  organization: {name: 'Acme'},
  lastMessage: {plaintextContent: 'Done. Your trial is extended to Dec 14.', author: maya},
  members: [jordan, maya]
}
const resolvedThread = {
  ...openThread,
  id: 'supportThread:resolved',
  threadStatus: 'resolved',
  subject: 'Billing question',
  lastMessageAt: '2026-10-01T08:30:00'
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
    <SupportThreadListRow
      thread={thread as unknown as SupportThreadListRow_thread$key}
      isSelected={isSelected}
      now={now}
      replace
    />
  )
  const router = createTestRouter({
    routes: {'/notifications/history': rowElement},
    initialEntry: `/notifications/history${initialSearch}`
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  const row = container.querySelector('a')!
  const message = row.querySelector('.text-sm')!
  const metaLine = message.nextElementSibling!
  return {router, row, message, metaLine}
}

test('an open conversation reads Maya · Parabol Support: {snippet}, the time · Acme and Open in plain text', async () => {
  const {row, message, metaLine} = await renderRow(openThread)
  expect(message.textContent).toBe(
    'Maya · Parabol Support: Done. Your trial is extended to Dec 14.'
  )
  expect(message.querySelector('b')!.textContent).toBe('Maya')
  expect(metaLine.textContent).toBe('2 minutes ago · AcmeOpen')
  const openLabel = Array.from(metaLine.children).find(({textContent}) => textContent === 'Open')!
  expect(openLabel.className).not.toMatch(/accent|font-semibold/)
  expect(openLabel.querySelector('svg')).toBeNull()
  expect(row.textContent).not.toContain('Unread')
})

test('a resolved one reads Billing question with Parabol Support, Oct 1 · Acme and Resolved', async () => {
  const {message, metaLine} = await renderRow(resolvedThread)
  expect(message.textContent).toBe('Billing question with Parabol Support')
  expect(message.querySelector('b')!.textContent).toBe('Billing question')
  expect(metaLine.textContent).toBe('Oct 1 · AcmeResolved')
  expect(metaLine.querySelector('svg')).not.toBeNull()
  expect(metaLine.textContent).not.toContain('Open')
})

test('with no staff member yet it reads {subject} with Parabol Support, still Open', async () => {
  const {message, metaLine} = await renderRow({
    ...openThread,
    members: [jordan],
    lastMessage: {plaintextContent: 'Can we get 2 more weeks?', author: jordan}
  })
  expect(message.textContent).toBe('Trial extension with Parabol Support')
  expect(message.querySelector('b')!.textContent).toBe('Trial extension')
  expect(metaLine.textContent).toBe('2 minutes ago · AcmeOpen')
})

test('when the customer wrote last it reads {subject} with Parabol Support, still Open', async () => {
  const {message, metaLine} = await renderRow({
    ...openThread,
    lastMessage: {plaintextContent: 'Thanks, that worked', author: jordan}
  })
  expect(message.textContent).toBe('Trial extension with Parabol Support')
  expect(message.textContent).not.toContain('Thanks, that worked')
  expect(metaLine.textContent).toBe('2 minutes ago · AcmeOpen')
})

test('names the staff member who wrote last, not the newest to join', async () => {
  const {message} = await renderRow({
    ...openThread,
    members: [jordan, maya, sam],
    lastMessage: {plaintextContent: 'Done. Your trial is extended to Dec 14.', author: maya}
  })
  expect(message.textContent).toBe(
    'Maya · Parabol Support: Done. Your trial is extended to Dec 14.'
  )
})

test('with no last message it reads {subject} with Parabol Support, never a dangling colon', async () => {
  const {message, metaLine} = await renderRow({...openThread, lastMessage: null})
  expect(message.textContent).toBe('Trial extension with Parabol Support')
  expect(message.textContent).not.toContain(':')
  expect(metaLine.textContent).toBe('2 minutes ago · AcmeOpen')
})

test('shows the Parabol mark and no unread dot', async () => {
  const {row} = await renderRow(openThread)
  const avatar = row.firstElementChild!
  expect(avatar.getAttribute('aria-hidden')).toBe('true')
  expect(avatar.className).toContain('border-hairline-strong')
  expect(row.querySelector('.size-2')).toBeNull()
})

test('is the row element for its id and marks itself current when selected', async () => {
  const {row} = await renderRow(openThread, {isSelected: true})
  expect(row.id).toBe(getNotificationRowElementId(supportThreadId))
  expect(row.getAttribute('aria-current')).toBe('page')
})

test('selecting it writes supportThread in History and clears the other selections', async () => {
  const {router, row} = await renderRow(openThread, {
    initialSearch: '?notification=n1&meeting=m1&whatsNew=w1'
  })
  await act(async () => {
    row.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/notifications/history')
  expect(router.state.location.search).toEqual({supportThread: supportThreadId})
})
