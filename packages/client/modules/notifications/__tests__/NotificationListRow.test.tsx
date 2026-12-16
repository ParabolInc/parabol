import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationListRow_notification$key} from '../../../__generated__/NotificationListRow_notification.graphql'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import {CALLOUT_TONE_STYLES} from '../../../tiptap/extensions/callout/calloutToneStyles'
import sleep from '../../../utils/sleep'
import getOpenTeamTasksAction from '../content/getOpenTeamTasksAction'
import type {NotificationContent} from '../content/NotificationContent'
import type {NotificationBurst} from '../groupNotificationBursts'
import NotificationListRow from '../NotificationListRow'

let mockContent: NotificationContent
let mockContentBurst: unknown

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../content/NotificationContentPicker', () => ({
  __esModule: true,
  default: ({
    burst,
    children
  }: {
    burst: unknown
    children: (content: NotificationContent) => unknown
  }) => {
    mockContentBurst = burst
    return children(mockContent)
  }
}))
jest.mock('../../../ui/Avatar/AvatarImage', () => ({
  AvatarImage: ({src, alt}: {src?: string; alt?: string}) =>
    jest.requireActual('react').createElement('img', {src, alt})
}))

const now = Date.parse('2026-12-03T12:00:00.000Z')
const twoHoursAgo = '2026-12-03T10:00:00.000Z'

const openDiscussionContent: NotificationContent = {
  avatar: {kind: 'person', picture: null},
  message: (
    <>
      <b>Maya</b> mentioned you in a discussion
    </>
  ),
  place: 'C Team',
  action: {label: 'Open discussion', href: '/meet/meeting1'}
}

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
  status?: 'UNREAD' | 'READ' | 'CLICKED'
  isSelected?: boolean
  replace?: boolean
  content?: NotificationContent
  burst?: NotificationBurst | null
  createdAt?: string
  list?: 'inbox' | 'history'
  initialSearch?: string
}

const renderRow = async ({
  status = 'UNREAD',
  isSelected = false,
  replace = false,
  content = openDiscussionContent,
  burst = null,
  createdAt = twoHoursAgo,
  list,
  initialSearch = ''
}: RenderOptions = {}) => {
  mockContent = content
  const notification = {
    id: 'notification1',
    status,
    createdAt
  } as unknown as NotificationListRow_notification$key
  const rowElement = (
    <NotificationListRow
      notification={notification}
      isSelected={isSelected}
      now={now}
      replace={replace}
      burst={burst}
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
  const sentence = row.querySelector('b')!.parentElement!
  const unreadDot = row.querySelector('.bg-rose-500')!
  const metaLine = row.querySelector('.text-fg-secondary')!
  return {router, row, sentence, unreadDot, metaLine}
}

test('an unread row reads as unread three ways', async () => {
  const {row, sentence, unreadDot} = await renderRow({status: 'UNREAD'})
  expect(sentence.className).toContain('font-medium')
  expect(unreadDot.className).not.toContain('invisible')
  expect(row.textContent!.startsWith('Unread')).toBe(true)
})

test.each(['READ', 'CLICKED'] as const)(
  'a %s row shows no dot and no unread text',
  async (status) => {
    const {row, sentence, unreadDot} = await renderRow({status})
    expect(sentence.className).not.toContain('font-medium')
    expect(unreadDot.className).toContain('invisible')
    expect(row.textContent).not.toContain('Unread')
  }
)

test('a selected row is marked current and picked', async () => {
  const {row} = await renderRow({isSelected: true})
  expect(row.getAttribute('aria-current')).toBe('page')
  expect(row.className).toContain('bg-surface-row-picked')
  expect(row.className).toContain('shadow-[inset_3px_0_0_var(--color-accent-active)]')
  expect(row.className).not.toContain('hover:bg-surface-hover')
})

test('another row is not marked current or picked, and answers a hover', async () => {
  const {row} = await renderRow({isSelected: false})
  expect(row.getAttribute('aria-current')).toBeNull()
  expect(row.className).not.toContain('bg-surface-row-picked')
  expect(row.className).toContain('hover:bg-surface-hover')
})

test('the focus outline sits inside the row, so the scrolling list does not clip it', async () => {
  const {row} = await renderRow()
  expect(row.className).toContain('focus-visible:outline-accent-strong')
  expect(row.className).toContain('focus-visible:-outline-offset-2')
  expect(row.className).not.toContain('focus-visible:outline-offset-2')
})

test('the meta line names time and place, then the action', async () => {
  const {metaLine} = await renderRow()
  expect(metaLine.textContent).toContain('2 hours ago · C Team')
  const action = metaLine.querySelector('.text-accent-strong')!
  expect(action.textContent).toBe('Open discussion')
})

test("draws an action's short label when it has one", async () => {
  const {metaLine} = await renderRow({
    content: {
      ...openDiscussionContent,
      action: {
        label: 'See Team Health responses',
        shortLabel: 'See Health responses',
        href: '/meet/m1'
      }
    }
  })
  expect(metaLine.querySelector('.text-accent-strong')!.textContent).toBe('See Health responses')
  expect(metaLine.textContent).not.toContain('See Team Health responses')
})

test("a task notification's row says Open tasks, however long its team's name", async () => {
  const longTeamName = 'The Extremely Long Platform Reliability Guild Team'
  const {row, metaLine} = await renderRow({
    content: {
      ...openDiscussionContent,
      place: longTeamName,
      action: getOpenTeamTasksAction({id: 'team1', name: longTeamName}, [])
    }
  })
  expect(metaLine.querySelector('.text-accent-strong')!.textContent).toBe('Open tasks')
  expect(row.textContent).toContain(longTeamName)
})

test('wraps a long unbroken email in the sentence, and a long one-word place in the meta line', async () => {
  const longEmail = 'n12-longemailrequesterwithanunbrokenaddressthatkeepsonrunning@example.org'
  const longOneWordTeamName = 'Interdepartmentalplatformreliabilityengineeringcommittee'
  const {sentence, metaLine} = await renderRow({
    content: {
      ...openDiscussionContent,
      message: (
        <>
          <b>{longEmail}</b> wants to join your organization
        </>
      ),
      place: longOneWordTeamName
    }
  })
  expect(sentence.textContent).toBe(`${longEmail} wants to join your organization`)
  expect(sentence.className.split(' ')).toContain('wrap-break-word')
  expect(sentence.parentElement!.className.split(' ')).toContain('min-w-0')
  const timeAndPlace = metaLine.firstElementChild!
  expect(timeAndPlace.textContent).toBe(`2 hours ago · ${longOneWordTeamName}`)
  expect(timeAndPlace.className.split(' ')).toEqual(
    expect.arrayContaining(['wrap-break-word', 'min-w-0'])
  )
})

test('the meta line names the time alone when the notification has no place', async () => {
  const {metaLine} = await renderRow({content: {...openDiscussionContent, place: null}})
  expect(metaLine.firstElementChild!.textContent).toBe('2 hours ago')
})

test('the meta line has no action when the notification has none', async () => {
  const {metaLine} = await renderRow({content: {...openDiscussionContent, action: null}})
  expect(metaLine.textContent).toBe('2 hours ago · C Team')
  expect(metaLine.querySelector('.text-accent-strong')).toBeNull()
})

test('a resolved label replaces the action', async () => {
  const {metaLine} = await renderRow({
    content: {...openDiscussionContent, resolvedLabel: 'Marked done'}
  })
  expect(metaLine.textContent).not.toContain('Open discussion')
  expect(metaLine.querySelector('.text-accent-strong')).toBeNull()
  const resolvedCheck = metaLine.querySelector('svg')!
  const resolvedMark = resolvedCheck.parentElement!
  expect(resolvedMark.textContent).toBe('Marked done')
  expect(resolvedMark.className).toContain('text-fg-primary')
  expect(resolvedCheck.getAttribute('class')).toContain(CALLOUT_TONE_STYLES.tip.iconClass)
})

test('the row links to its selection', async () => {
  const {row} = await renderRow()
  expect(row.getAttribute('href')).toBe('/notifications?notification=notification1')
  expect(row.id).toBe('notification-row-notification1')
})

test('selecting a row adds a history entry', async () => {
  const {router, row} = await renderRow({replace: false})
  await act(async () => {
    row.click()
    await sleep(10)
  })
  expect(router.history.length).toBe(2)
  expect(router.state.location.search).toEqual({notification: 'notification1'})
})

test('selecting a row replaces the current history entry when asked', async () => {
  const {router, row} = await renderRow({replace: true})
  await act(async () => {
    row.click()
    await sleep(10)
  })
  expect(router.history.length).toBe(1)
  expect(router.state.location.search).toEqual({notification: 'notification1'})
})

test('the row has one interactive element, its link', async () => {
  await renderRow({
    content: {...openDiscussionContent, action: {label: 'Accept invitation', onAct: jest.fn()}}
  })
  expect(container.querySelectorAll('a')).toHaveLength(1)
  expect(container.querySelectorAll('button, [role=button]')).toHaveLength(0)
})

test('clicking the action label selects the row and never runs the action', async () => {
  const onAct = jest.fn()
  const {router, metaLine} = await renderRow({
    content: {...openDiscussionContent, action: {label: 'Accept invitation', onAct}}
  })
  await act(async () => {
    metaLine.querySelector<HTMLElement>('.text-accent-strong')!.click()
    await sleep(10)
  })
  expect(onAct).not.toHaveBeenCalled()
  expect(router.state.location.search).toEqual({notification: 'notification1'})
})

const designResearchOps = {
  notificationIds: ['notification1', 'k2', 'k3'],
  unreadIds: ['k3'],
  teamNames: ['Design', 'Research', 'Ops']
}

test('a burst row reads unread while any member is', async () => {
  const {row, sentence, unreadDot} = await renderRow({status: 'READ', burst: designResearchOps})
  expect(sentence.className).toContain('font-medium')
  expect(unreadDot.className).not.toContain('invisible')
  expect(row.textContent!.startsWith('Unread')).toBe(true)
})

test('a burst row reads read once every member is', async () => {
  const {row, unreadDot} = await renderRow({
    status: 'READ',
    burst: {...designResearchOps, unreadIds: []}
  })
  expect(unreadDot.className).toContain('invisible')
  expect(row.textContent).not.toContain('Unread')
})

test('hands its burst to its content', async () => {
  await renderRow({burst: designResearchOps})
  expect(mockContentBurst).toBe(designResearchOps)
})

const renderHistoryRow = (options: RenderOptions = {}) =>
  renderRow({createdAt: '2026-11-22T10:00:00', ...options, list: 'history'})

test('a History row has no read state, even for an unread notification', async () => {
  const {row, sentence} = await renderHistoryRow({status: 'UNREAD'})
  expect(row.textContent).not.toContain('Unread')
  expect(row.querySelector('.bg-rose-500')).toBeNull()
  expect(sentence.className).not.toContain('font-medium')
})

test('a History row names its date and place, with no action', async () => {
  const {metaLine} = await renderHistoryRow()
  expect(metaLine.textContent).toBe('Nov 22 · C Team')
  expect(metaLine.querySelector('.text-accent-strong')).toBeNull()
})

test('a History row shows no resolved label', async () => {
  const {metaLine} = await renderHistoryRow({
    content: {...openDiscussionContent, resolvedLabel: 'Marked done'}
  })
  expect(metaLine.textContent).toBe('Nov 22 · C Team')
  expect(metaLine.querySelector('svg')).toBeNull()
})

test('a History row from today reads its time as Inbox does', async () => {
  const {metaLine} = await renderHistoryRow({createdAt: twoHoursAgo})
  expect(metaLine.textContent).toBe('2 hours ago · C Team')
})

test('a History row links to its selection in History', async () => {
  const {router, row} = await renderHistoryRow()
  expect(row.getAttribute('href')).toBe('/notifications/history?notification=notification1')
  expect(row.id).toBe('notification-row-notification1')
  await act(async () => {
    row.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/notifications/history')
  expect(router.state.location.search).toEqual({notification: 'notification1'})
})

test('selecting a History notification row clears a selected meeting', async () => {
  const {router, row} = await renderHistoryRow({initialSearch: '?meeting=event1'})
  await act(async () => {
    row.click()
    await sleep(10)
  })
  expect(router.state.location.search).toEqual({notification: 'notification1'})
})
