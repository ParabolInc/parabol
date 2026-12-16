import '../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {Outlet, RouterProvider} from '@tanstack/react-router'
import {act, useEffect} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationListRow_notification$key} from '../../../__generated__/NotificationListRow_notification.graphql'
import type {NotificationsPage_viewer$key} from '../../../__generated__/NotificationsPage_viewer.graphql'
import type {NotificationStatusEnum} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import type {SupportStartOrg} from '../../../hooks/useSupportStartOrgs'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import backLinkClassName from '../../../ui/backLinkClassName'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import typeIntoInput from '../../../utils/__tests__/typeIntoInput'
import openRequestToJoinOrgReview from '../../../utils/openRequestToJoinOrgReview'
import sleep from '../../../utils/sleep'
import type {NotificationContent} from '../content/NotificationContent'
import type {NotificationScope} from '../getNotificationScope'
import type {NotificationBurst} from '../groupNotificationBursts'
import keepNotificationsArrival from '../keepNotificationsArrival'
import NotificationsPage from '../NotificationsPage'
import useMarkReadAfterDwell, {READ_DWELL_MS} from '../pane/useMarkReadAfterDwell'
import makeInboxSupportThread from '../support/__tests__/makeInboxSupportThread'
import type {InboxSupportThread} from '../support/useInboxSupportThreads'
import type {InboxNotification} from '../useInboxNotifications'
import makeInboxWhatsNewEntry from '../whatsNew/__tests__/makeInboxWhatsNewEntry'
import type {InboxWhatsNewEntry} from '../whatsNew/useInboxWhatsNew'
import makeInboxNotification from './makeInboxNotification'
import pressLetterKey from './pressLetterKey'

const mockBreakpoint = {isWide: true, listeners: new Set<() => void>()}
const mockPaneMounts: string[] = []
const mockWhatsNewPaneMounts: string[] = []
const mockPaneBurst = {latest: undefined as NotificationBurst | null | undefined}
const mockInbox = {
  notifications: [] as InboxNotification[],
  viewerTeamIds: new Set<string>() as ReadonlySet<string>,
  leftTeamNotificationIds: new Set<string>() as ReadonlySet<string>,
  listeners: new Set<() => void>()
}
const mockPickPrompt = {mounts: 0}
const mockWhatsNew = {entries: [] as InboxWhatsNewEntry[]}
const mockSupport = {threads: [] as InboxSupportThread[], unreadMessageCount: 0}
const mockStartOrgs = {orgs: [] as SupportStartOrg[]}
const mockExecute = jest.fn()
const scrollIntoViewMock = jest.fn()
const originalScrollIntoView = HTMLElement.prototype.scrollIntoView

const MockPane = ({
  notificationId,
  burst
}: {
  notificationId: string
  burst: NotificationBurst | null
}) => {
  const shownNotification = mockInbox.notifications.find(({id}) => id === notificationId) ?? null
  mockPaneBurst.latest = burst
  useMarkReadAfterDwell(shownNotification, burst)
  useEffect(() => {
    mockPaneMounts.push(notificationId)
  }, [])
  return (
    <div data-pane={notificationId}>
      <button type='button'>Open discussion</button>
    </div>
  )
}

const MockPickPrompt = () => {
  useEffect(() => {
    mockPickPrompt.mounts += 1
  }, [])
  return <div data-pick-prompt='' />
}

const mockContent: NotificationContent = {
  avatar: {kind: 'person', picture: null},
  message: <b>Maya</b>,
  place: 'C Team',
  action: {label: 'Open discussion', href: '/meet/meeting1'}
}

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../useInboxNotifications', () => ({
  __esModule: true,
  default: () => {
    const notifications: InboxNotification[] = jest.requireActual('react').useSyncExternalStore(
      (onChange: () => void) => {
        mockInbox.listeners.add(onChange)
        return () => mockInbox.listeners.delete(onChange)
      },
      () => mockInbox.notifications
    )
    return {
      notifications,
      unreadNotificationCount:
        notifications.filter(({status}) => status === 'UNREAD').length +
        mockSupport.unreadMessageCount,
      viewerTeamIds: mockInbox.viewerTeamIds,
      leftTeamNotificationIds: mockInbox.leftTeamNotificationIds,
      hasMoreThanCap: false,
      newestLoadedCreatedAt: twoHoursAgo
    }
  }
}))
jest.mock('../whatsNew/useInboxWhatsNew', () => ({
  __esModule: true,
  default: () => mockWhatsNew.entries
}))
jest.mock('../support/useInboxSupportThreads', () => ({
  __esModule: true,
  default: () => mockSupport.threads
}))
jest.mock('../../../hooks/useSupportStartOrgs', () => ({
  __esModule: true,
  default: () => mockStartOrgs.orgs
}))
jest.mock('../../../hooks/useBreakpoint', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('react').useSyncExternalStore(
      (onChange: () => void) => {
        mockBreakpoint.listeners.add(onChange)
        return () => mockBreakpoint.listeners.delete(onChange)
      },
      () => mockBreakpoint.isWide
    )
}))
jest.mock('../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({authObj: {sub: 'user1', rol: null}})
}))
jest.mock('../../../hooks/useDocumentTitle', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../../hooks/useRefreshInterval', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../content/NotificationContentPicker', () => ({
  __esModule: true,
  default: ({children}: {children: (content: NotificationContent) => unknown}) =>
    children(mockContent)
}))
jest.mock('../../../ui/Avatar/AvatarImage', () => ({
  AvatarImage: ({src, alt}: {src?: string; alt?: string}) =>
    jest.requireActual('react').createElement('img', {src, alt})
}))
jest.mock('../pane/usePreloadPaneNeighbours', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../pane/NotificationDetailPaneRoot', () => ({
  __esModule: true,
  default: (props: {notificationId: string; burst: NotificationBurst | null}) => (
    <MockPane {...props} />
  )
}))
jest.mock('../whatsNew/WhatsNewPaneRoot', () => ({
  __esModule: true,
  default: ({whatsNewEntryId}: {whatsNewEntryId: string}) => {
    jest.requireActual('react').useEffect(() => {
      mockWhatsNewPaneMounts.push(whatsNewEntryId)
    }, [])
    return <div data-whats-new-pane={whatsNewEntryId} />
  }
}))
jest.mock('../support/SupportThreadPaneRoot', () => ({
  __esModule: true,
  default: ({supportThreadId}: {supportThreadId: string}) => (
    <div data-support-thread-pane={supportThreadId} />
  )
}))
jest.mock('../support/SupportNewThreadPane', () => ({
  __esModule: true,
  default: ({startOrgs}: {startOrgs: SupportStartOrg[]}) => (
    <div data-support-new-thread-pane={startOrgs.map(({id}) => id).join(',')} />
  )
}))
jest.mock('../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [(...args: unknown[]) => mockExecute(...args), false]
}))
jest.mock('../NotificationsPickPrompt', () => ({
  __esModule: true,
  default: () => <MockPickPrompt />
}))

const twoHoursAgo = '2026-12-03T10:00:00.000Z'
const viewerRef = {} as unknown as NotificationsPage_viewer$key
const readAfter = '2026-11-03T00:00:00.000Z'

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
  HTMLElement.prototype.scrollIntoView = scrollIntoViewMock
})

afterAll(async () => {
  HTMLElement.prototype.scrollIntoView = originalScrollIntoView
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockPaneMounts.length = 0
  mockWhatsNewPaneMounts.length = 0
  mockPaneBurst.latest = undefined
  mockPickPrompt.mounts = 0
  mockExecute.mockClear()
  scrollIntoViewMock.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const makeNotification = (id: string, status: NotificationStatusEnum, searchText = '') =>
  makeInboxNotification(id, status, {
    searchText,
    notificationRef: {
      id,
      status,
      createdAt: twoHoursAgo
    } as unknown as NotificationListRow_notification$key
  })

const mixedNotifications = [
  makeNotification('n1', 'READ'),
  makeNotification('n2', 'UNREAD'),
  makeNotification('n3', 'UNREAD')
]
const readNotifications = [makeNotification('n1', 'READ'), makeNotification('n2', 'CLICKED')]

interface RenderOptions {
  isWide: boolean
  notifications?: InboxNotification[]
  viewerTeamIds?: ReadonlySet<string>
  leftTeamNotificationIds?: ReadonlySet<string>
  initialEntry?: string
  loaders?: Record<string, () => Promise<unknown>>
}

const renderPage = async ({
  isWide,
  notifications = mixedNotifications,
  viewerTeamIds = new Set(),
  leftTeamNotificationIds = new Set(),
  initialEntry = '/notifications',
  loaders
}: RenderOptions) => {
  mockBreakpoint.isWide = isWide
  mockInbox.notifications = notifications
  mockInbox.viewerTeamIds = viewerTeamIds
  mockInbox.leftTeamNotificationIds = leftTeamNotificationIds
  const router = createTestRouter({
    routes: {
      '/notifications': <NotificationsPage viewerRef={viewerRef} readAfter={readAfter} />,
      '/meetings': <div />,
      '/team/$teamId': <div />,
      '/organization-join-request/$requestId': <div />
    },
    initialEntry,
    loaders
  })
  await act(async () => {
    root.render(
      <RadixTooltip.Provider>
        <RouterProvider router={router} />
      </RadixTooltip.Provider>
    )
    await sleep(10)
  })
  return {router}
}

const resizeTo = async (isWide: boolean) => {
  mockBreakpoint.isWide = isWide
  await act(async () => {
    mockBreakpoint.listeners.forEach((notify) => notify())
    await sleep(10)
  })
}

const changeInbox = async (notifications: InboxNotification[]) => {
  mockInbox.notifications = notifications
  await act(async () => {
    mockInbox.listeners.forEach((notify) => notify())
    await sleep(10)
  })
}

const goToBarePage = async (router: ReturnType<typeof createTestRouter>) => {
  await act(async () => {
    await router.navigate({to: '/notifications'})
    await sleep(10)
  })
}

const clickAndSettle = async (element: HTMLElement) => {
  await act(async () => {
    element.click()
    await sleep(10)
  })
}

const getListColumn = () => container.querySelector('section')!
const getPaneColumn = () => container.querySelector('section + div')!
const getPaneFrame = () => getPaneColumn().firstElementChild!.lastElementChild!
const getRow = (id: string) => container.querySelector<HTMLElement>(`#notification-row-${id}`)!
const getRowIds = () =>
  Array.from(container.querySelectorAll('[id^=notification-row-]')).map(({id}) =>
    id.replace('notification-row-', '')
  )
const getPane = () => container.querySelector('[data-pane]')
const getPickPrompt = () => container.querySelector('[data-pick-prompt]')
const getHotkeyHint = () => container.querySelector('kbd')?.parentElement
const getCaughtUpHeading = () =>
  Array.from(container.querySelectorAll('h2')).find(
    ({textContent}) => textContent === 'You’re all caught up'
  )
const goBackWithTheBackLink = async () => {
  await clickAndSettle(getPaneColumn().querySelector('a')!)
}
const goBackWithBrowserBack = async (router: ReturnType<typeof createTestRouter>) => {
  await act(async () => {
    router.history.back()
    await sleep(10)
  })
}

test('selects the newest unread notification on arrival at 1024 px and wider', async () => {
  const {router} = await renderPage({isWide: true})
  expect(router.state.location.href).toBe('/notifications?notification=n2')
  expect(router.history.length).toBe(1)
  expect(getPane()!.getAttribute('data-pane')).toBe('n2')
  expect(getRow('n2').getAttribute('aria-current')).toBe('page')
  expect(getCaughtUpHeading()).toBeUndefined()
})

test('selects nothing on arrival below 1024 px', async () => {
  const {router} = await renderPage({isWide: false})
  expect(router.state.location.href).toBe('/notifications')
  expect(router.history.length).toBe(1)
  expect(container.querySelectorAll('[id^=notification-row-]')).toHaveLength(3)
  expect(getPane()).toBeNull()
  expect(getListColumn().classList.contains('hidden')).toBe(false)
  expect(getPaneColumn().classList.contains('hidden')).toBe(true)
  expect(mockPaneMounts).toEqual([])
})

test.each([
  {layout: 'pushes below 1024 px', isWide: false, expectedHistoryLength: 2},
  {layout: 'replaces at 1024 px and wider', isWide: true, expectedHistoryLength: 1}
])('selecting a row $layout', async ({isWide, expectedHistoryLength}) => {
  const {router} = await renderPage({isWide, notifications: readNotifications})
  expect(router.history.length).toBe(1)
  await clickAndSettle(getRow('n1'))
  expect(router.history.length).toBe(expectedHistoryLength)
  expect(router.state.location.href).toBe('/notifications?notification=n1')
  expect(getPane()!.getAttribute('data-pane')).toBe('n1')
})

test('shows the caught-up pane when nothing is selected and nothing is unread', async () => {
  const {router} = await renderPage({isWide: true, notifications: readNotifications})
  expect(router.state.location.href).toBe('/notifications')
  expect(getCaughtUpHeading()).toBeDefined()
  expect(getPaneColumn().contains(getCaughtUpHeading()!)).toBe(true)
  expect(getPane()).toBeNull()
  expect(getPickPrompt()).toBeNull()
  expect(container.querySelectorAll('[id^=notification-row-]')).toHaveLength(2)
})

test('does not draw the caught-up pane below 1024 px', async () => {
  await renderPage({isWide: false, notifications: readNotifications})
  expect(getCaughtUpHeading()).toBeUndefined()
})

test('below 1024 px a selection hides the list and Back returns to it', async () => {
  const {router} = await renderPage({isWide: false, initialEntry: '/notifications?notification=n1'})
  expect(getListColumn().classList.contains('hidden')).toBe(true)
  expect(getPaneColumn().classList.contains('hidden')).toBe(false)
  expect(getPane()!.getAttribute('data-pane')).toBe('n1')
  const backLink = getPaneColumn().querySelector('a')!
  expect(backLink.textContent).toBe('Back to Notifications')
  expect(backLink.querySelector('.sr-only')!.textContent).toBe('Back to ')
  expect(backLink.getAttribute('href')).toBe('/notifications')
  expect(backLink.getAttribute('aria-current')).toBeNull()
  expect(backLink.className).toBe(`${backLinkClassName} ${focusOutlineClassName}`)
  expect(backLink.parentElement!.className).toBe('sidebar-left:hidden px-4 pt-4')
  await clickAndSettle(backLink)
  expect(router.state.location.href).toBe('/notifications')
  expect(getListColumn().classList.contains('hidden')).toBe(false)
  expect(getPaneColumn().classList.contains('hidden')).toBe(true)
  expect(getPane()).toBeNull()
})

test('a deep link to an older notification opens its pane without auto-selecting another', async () => {
  const {router} = await renderPage({isWide: true, initialEntry: '/notifications?notification=n1'})
  expect(router.state.location.href).toBe('/notifications?notification=n1')
  expect(router.history.length).toBe(1)
  expect(getPane()!.getAttribute('data-pane')).toBe('n1')
  expect(mockPaneMounts).toEqual(['n1'])
  expect(getRow('n1').getAttribute('aria-current')).toBe('page')
  expect(getRow('n2').getAttribute('aria-current')).toBeNull()
})

test('an open What’s new entry is not a bare arrival', async () => {
  const {router} = await renderPage({
    isWide: true,
    initialEntry: '/notifications?whatsNew=WhatsNew:fixtureEntry'
  })
  expect(router.state.location.search).toEqual({whatsNew: 'WhatsNew:fixtureEntry'})
  expect(router.history.length).toBe(1)
  expect(getPane()).toBeNull()
  expect(mockPaneMounts).toEqual([])
  expect(getRow('n2').getAttribute('aria-current')).toBeNull()
})

test('?whatsNew= opens the What’s new pane on Inbox', async () => {
  await renderPage({isWide: false, initialEntry: '/notifications?whatsNew=WhatsNew:fixtureEntry'})
  expect(mockWhatsNewPaneMounts).toEqual(['WhatsNew:fixtureEntry'])
  const whatsNewPane = container.querySelector('[data-whats-new-pane]')!
  expect(getPaneColumn().contains(whatsNewPane)).toBe(true)
  expect(getPaneColumn().classList.contains('hidden')).toBe(false)
  expect(getListColumn().classList.contains('hidden')).toBe(true)
  expect(getPane()).toBeNull()
})

test('arrival leaves a selected conversation alone', async () => {
  const {router} = await renderPage({
    isWide: true,
    initialEntry: '/notifications?supportThread=supportThread1'
  })
  expect(router.state.location.search).toEqual({supportThread: 'supportThread1'})
  expect(router.history.length).toBe(1)
  expect(getPane()).toBeNull()
  expect(mockPaneMounts).toEqual([])
  expect(getRow('n2').getAttribute('aria-current')).toBeNull()
})

test('a selected conversation opens the detail column on a phone', async () => {
  const {router} = await renderPage({
    isWide: false,
    initialEntry: '/notifications?supportThread=supportThread1'
  })
  expect(getPaneColumn().classList.contains('hidden')).toBe(false)
  expect(getListColumn().classList.contains('hidden')).toBe(true)
  await goBackWithTheBackLink()
  expect(router.state.location.href).toBe('/notifications')
  expect(getListColumn().classList.contains('hidden')).toBe(false)
  expect(getPaneColumn().classList.contains('hidden')).toBe(true)
})

test('mounts the conversation Root with the id', async () => {
  await renderPage({isWide: true, initialEntry: '/notifications?supportThread=supportThread1'})
  const supportThreadPane = getPaneColumn().querySelector('[data-support-thread-pane]')!
  expect(supportThreadPane.getAttribute('data-support-thread-pane')).toBe('supportThread1')
  expect(getPane()).toBeNull()
  expect(mockWhatsNewPaneMounts).toEqual([])
})

test('a selected conversation draws no J and K hint, so its reply box ends the pane', async () => {
  await renderPage({isWide: true, initialEntry: '/notifications?supportThread=supportThread1'})
  expect(getHotkeyHint()).toBeUndefined()
  expect(getPaneFrame().lastElementChild!.getAttribute('data-support-thread-pane')).toBe(
    'supportThread1'
  )
})

test('the open notification reads as not found once the viewer leaves its team', async () => {
  const {router} = await renderPage({isWide: true})
  expect(getPane()!.getAttribute('data-pane')).toBe('n2')
  mockInbox.leftTeamNotificationIds = new Set(['n2'])
  await changeInbox([makeNotification('n1', 'READ'), makeNotification('n3', 'UNREAD')])
  expect(router.state.location.href).toBe('/notifications?notification=n2')
  expect(getPane()).toBeNull()
  expect(getPaneColumn().textContent).toContain('That notification was not found.')
  expect(getPaneColumn().querySelector('button')).toBeNull()
  expect(getHotkeyHint()).toBeDefined()
})

test('below 1024 px a left-team notification param takes focus on its not-found message, once per param', async () => {
  const {router} = await renderPage({
    isWide: false,
    leftTeamNotificationIds: new Set(['n8', 'n9']),
    initialEntry: '/notifications?notification=n8'
  })
  const message = getPaneFrame().firstElementChild!
  expect(message.textContent).toBe('That notification was not found.')
  expect(document.activeElement).toBe(message)
  await act(async () => getPaneColumn().querySelector('a')!.focus())
  expect(document.activeElement).not.toBe(message)
  await act(async () => {
    await router.navigate({to: '/notifications', search: {notification: 'n9'}})
    await sleep(10)
  })
  const nextMessage = getPaneFrame().firstElementChild!
  expect(nextMessage.textContent).toBe('That notification was not found.')
  expect(document.activeElement).toBe(nextMessage)
})

test('at 1024 px and wider a left-team notification param leaves focus alone', async () => {
  await renderPage({
    isWide: true,
    leftTeamNotificationIds: new Set(['n9']),
    initialEntry: '/notifications?notification=n9'
  })
  expect(getPaneColumn().textContent).toContain('That notification was not found.')
  expect(document.activeElement).toBe(document.body)
})

test('a deep link keeps its selection when the id is in no row', async () => {
  const {router} = await renderPage({isWide: true, initialEntry: '/notifications?notification=old'})
  expect(router.state.location.href).toBe('/notifications?notification=old')
  expect(getPane()!.getAttribute('data-pane')).toBe('old')
  expect(container.querySelectorAll('[aria-current=page]')).toHaveLength(0)
})

test('a clicked row is picked, current and active together, and the others are none of them', async () => {
  await renderPage({isWide: false})
  await clickAndSettle(getRow('n2'))
  const rows = ['n1', 'n2', 'n3'].map(getRow)
  expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([null, 'page', null])
  expect(rows.map((row) => row.getAttribute('data-status'))).toEqual([null, 'active', null])
  expect(rows.map((row) => row.classList.contains('bg-surface-row-picked'))).toEqual([
    false,
    true,
    false
  ])
})

test('moving the selection mounts a fresh pane for the new notification', async () => {
  await renderPage({isWide: true})
  expect(mockPaneMounts).toEqual(['n2'])
  await clickAndSettle(getRow('n3'))
  expect(mockPaneMounts).toEqual(['n2', 'n3'])
})

test('a second navigation to the bare page selects the newest unread again', async () => {
  const {router} = await renderPage({isWide: true})
  expect(router.state.location.href).toBe('/notifications?notification=n2')
  await changeInbox([
    makeNotification('n1', 'READ'),
    makeNotification('n2', 'READ'),
    makeNotification('n3', 'UNREAD')
  ])
  expect(router.state.location.href).toBe('/notifications?notification=n2')
  await goToBarePage(router)
  expect(router.state.location.href).toBe('/notifications?notification=n3')
  expect(router.history.length).toBe(2)
  expect(getPane()!.getAttribute('data-pane')).toBe('n3')
  expect(mockPaneMounts).toEqual(['n2', 'n3'])
})

test('a navigation to the bare page selects the newest unread after a deep link too', async () => {
  const {router} = await renderPage({isWide: true, initialEntry: '/notifications?notification=n1'})
  expect(mockPaneMounts).toEqual(['n1'])
  await goToBarePage(router)
  expect(router.state.location.href).toBe('/notifications?notification=n2')
  expect(mockPaneMounts).toEqual(['n1', 'n2'])
})

test('a navigation to the bare page below 1024 px selects nothing', async () => {
  const {router} = await renderPage({isWide: false, initialEntry: '/notifications?notification=n1'})
  await goToBarePage(router)
  expect(router.state.location.href).toBe('/notifications')
  expect(getPane()).toBeNull()
  expect(mockPaneMounts).toEqual(['n1'])
})

test.each(['/meetings', '/team/team1'])(
  'leaving a wide page with unread notifications for %s lands there and selects nothing',
  async (destination) => {
    const {router} = await renderPage({isWide: true})
    expect(router.state.location.href).toBe('/notifications?notification=n2')
    await act(async () => {
      await router.navigate({href: destination})
      await sleep(10)
    })
    expect(router.state.location.href).toBe(destination)
    expect(router.state.resolvedLocation!.href).toBe(destination)
    expect(mockPaneMounts).toEqual(['n2'])
  }
)

test('clicking the selected Inbox tab on a wide page with nothing picked does nothing', async () => {
  const {router} = await renderPage({isWide: true, notifications: readNotifications})
  await changeInbox(mixedNotifications)
  expect(router.state.location.href).toBe('/notifications')
  const historyLength = router.history.length
  const locationState = router.state.location.state
  const inboxTab = container.querySelector<HTMLElement>('#notifications-inbox-tab')!
  await clickAndSettle(inboxTab)
  await act(async () => {
    await sleep(READ_DWELL_MS + 50)
  })
  expect(router.state.location.href).toBe('/notifications')
  expect(router.history.length).toBe(historyLength)
  expect(router.state.location.state).toEqual(locationState)
  expect(mockPaneMounts).toEqual([])
  expect(mockExecute).not.toHaveBeenCalled()
})

test('leaving the bare page while wide and unread lands on the next page and selects nothing', async () => {
  const {router} = await renderPage({isWide: true, notifications: readNotifications})
  await changeInbox(mixedNotifications)
  expect(router.state.location.href).toBe('/notifications')
  await act(async () => {
    await router.navigate({to: '/meetings'})
    await sleep(10)
  })
  expect(router.state.location.href).toBe('/meetings')
  expect(mockPaneMounts).toEqual([])
})

test('selects nothing while the router has settled on another page', async () => {
  mockBreakpoint.isWide = true
  mockInbox.notifications = mixedNotifications
  const router = createTestRouter({
    routes: {'/notifications': null, '/meetings': null},
    rootComponent: () => (
      <>
        <NotificationsPage viewerRef={viewerRef} readAfter={readAfter} />
        <Outlet />
      </>
    ),
    initialEntry: '/meetings'
  })
  await act(async () => {
    root.render(
      <RadixTooltip.Provider>
        <RouterProvider router={router} />
      </RadixTooltip.Provider>
    )
    await sleep(10)
  })
  expect(container.querySelector('section')).not.toBeNull()
  expect(router.state.resolvedLocation!.href).toBe('/meetings')
  expect(router.state.location.href).toBe('/meetings')
  expect(mockPaneMounts).toEqual([])
})

test.each([
  {layout: 'below 1024 px', isWide: false},
  {layout: 'at 1024 px and wider', isWide: true}
])('keeps the open pane while a navigation away loads $layout', async ({isWide}) => {
  let finishLoadingTeam = () => {}
  const teamLoading = new Promise<void>((resolve) => {
    finishLoadingTeam = resolve
  })
  const {router} = await renderPage({
    isWide,
    initialEntry: '/notifications?notification=n1',
    loaders: {'/team/$teamId': () => teamLoading}
  })
  let teamNavigation = Promise.resolve()
  await act(async () => {
    teamNavigation = router.navigate({href: '/team/team1'})
    await sleep(10)
  })
  expect(router.state.location.href).toBe('/team/team1')
  expect(router.state.resolvedLocation!.href).toBe('/notifications?notification=n1')
  expect(getPane()!.getAttribute('data-pane')).toBe('n1')
  expect(getPaneColumn().classList.contains('hidden')).toBe(false)
  expect(getListColumn().classList.contains('hidden')).toBe(true)
  expect(mockPaneMounts).toEqual(['n1'])
  await act(async () => {
    finishLoadingTeam()
    await teamNavigation
    await sleep(10)
  })
  expect(router.state.resolvedLocation!.href).toBe('/team/team1')
  expect(getPane()).toBeNull()
})

test('browser Back from a wide page with unread notifications returns to the page before', async () => {
  const {router} = await renderPage({isWide: true, initialEntry: '/meetings'})
  await goToBarePage(router)
  expect(router.state.location.href).toBe('/notifications?notification=n2')
  expect(router.history.length).toBe(2)
  await act(async () => {
    router.history.back()
    await sleep(10)
  })
  expect(router.state.location.href).toBe('/meetings')
  expect(router.state.resolvedLocation!.href).toBe('/meetings')
  expect(mockPaneMounts).toEqual(['n2'])
})

test('a list change alone selects nothing', async () => {
  const {router} = await renderPage({isWide: true, notifications: readNotifications})
  expect(getCaughtUpHeading()).toBeDefined()
  await changeInbox([makeNotification('n9', 'UNREAD'), ...readNotifications])
  expect(router.state.location.href).toBe('/notifications')
  expect(router.history.length).toBe(1)
  expect(getPane()).toBeNull()
  expect(mockPaneMounts).toEqual([])
})

test('resizing back to wide at the same location selects nothing after a list change', async () => {
  const {router} = await renderPage({isWide: true, notifications: readNotifications})
  await changeInbox([makeNotification('n9', 'UNREAD'), ...readNotifications])
  await resizeTo(false)
  await resizeTo(true)
  expect(router.state.location.href).toBe('/notifications')
  expect(getPane()).toBeNull()
  expect(mockPaneMounts).toEqual([])
})

test('selects on arrival when a narrow page becomes wide with nothing selected', async () => {
  const {router} = await renderPage({isWide: false})
  expect(router.state.location.href).toBe('/notifications')
  await resizeTo(true)
  expect(router.state.location.href).toBe('/notifications?notification=n2')
  expect(router.history.length).toBe(1)
  expect(getPane()!.getAttribute('data-pane')).toBe('n2')
})

test('a notification arriving on a caught-up wide page shows the pick prompt and marks nothing', async () => {
  const {router} = await renderPage({isWide: true, notifications: readNotifications})
  expect(getCaughtUpHeading()).toBeDefined()
  expect(getPickPrompt()).toBeNull()
  await changeInbox([makeNotification('n9', 'UNREAD'), ...readNotifications])
  expect(getPaneColumn().contains(getPickPrompt())).toBe(true)
  expect(getCaughtUpHeading()).toBeUndefined()
  expect(router.state.location.href).toBe('/notifications')
  expect(router.history.length).toBe(1)
  expect(getPane()).toBeNull()
  expect(mockPaneMounts).toEqual([])
})

test('shows no pick prompt below 1024 px', async () => {
  await renderPage({isWide: false})
  expect(getPickPrompt()).toBeNull()
})

test.each([
  {arrival: 'on first load', isWide: true, initialEntry: '/notifications', arrive: async () => {}},
  {arrival: 'from another page', isWide: true, initialEntry: '/meetings', arrive: goToBarePage},
  {
    arrival: 'from a selected notification',
    isWide: true,
    initialEntry: '/notifications?notification=n1',
    arrive: goToBarePage
  },
  {
    arrival: 'when a narrow page becomes wide',
    isWide: false,
    initialEntry: '/notifications',
    arrive: () => resizeTo(true)
  }
])(
  'never draws the pick prompt while arriving $arrival',
  async ({isWide, initialEntry, arrive}) => {
    const {router} = await renderPage({isWide, initialEntry})
    await arrive(router)
    expect(router.state.location.href).toBe('/notifications?notification=n2')
    expect(mockPickPrompt.mounts).toBe(0)
  }
)

test.each([
  {spelling: 'with a trailing slash', initialEntry: '/notifications/'},
  {spelling: 'in another letter case', initialEntry: '/Notifications'}
])('selects the newest unread on arrival at the page $spelling', async ({initialEntry}) => {
  const {router} = await renderPage({isWide: true, initialEntry})
  expect(router.state.location.href).toBe('/notifications?notification=n2')
  expect(router.history.length).toBe(1)
  expect(getPane()!.getAttribute('data-pane')).toBe('n2')
})

test('a resize to 1024 px while a navigation away loads selects nothing', async () => {
  let finishLoadingTeam = () => {}
  const teamLoading = new Promise<void>((resolve) => {
    finishLoadingTeam = resolve
  })
  const {router} = await renderPage({
    isWide: false,
    loaders: {'/team/$teamId': () => teamLoading}
  })
  let teamNavigation = Promise.resolve()
  await act(async () => {
    teamNavigation = router.navigate({href: '/team/team1'})
    await sleep(10)
  })
  await resizeTo(true)
  expect(router.state.location.href).toBe('/team/team1')
  await act(async () => {
    finishLoadingTeam()
    await teamNavigation
    await sleep(10)
  })
  expect(router.state.resolvedLocation!.href).toBe('/team/team1')
  expect(mockPaneMounts).toEqual([])
})

const openReviewOverPickPrompt = async () => {
  const {router} = await renderPage({isWide: true, notifications: readNotifications})
  await changeInbox([makeNotification('n9', 'UNREAD'), ...readNotifications])
  await act(async () => {
    openRequestToJoinOrgReview(router.navigate, 'request1')
    await sleep(10)
  })
  return {router}
}

const closeReviewWithCancel = (router: ReturnType<typeof createTestRouter>) =>
  router.navigate({to: '.', params: true, search: true, hash: true, replace: true})
const closeReviewWithBack = (router: ReturnType<typeof createTestRouter>) => router.history.back()

test('opening the join-request review on a bare wide page with unread notifications is not an arrival', async () => {
  const {router} = await openReviewOverPickPrompt()
  const {location} = router.state
  expect(location.href).toBe('/notifications')
  expect(location.maskedLocation?.pathname).toBe('/organization-join-request/request1')
  expect(location.state.orgJoinRequestId).toBe('request1')
  expect(getPane()).toBeNull()
  expect(mockPaneMounts).toEqual([])
  expect(getPaneColumn().contains(getPickPrompt())).toBe(true)
})

test.each([
  {closing: 'with its Cancel', closeReview: closeReviewWithCancel},
  {closing: 'with browser Back', closeReview: closeReviewWithBack}
])(
  'closing the join-request review $closing on a bare wide page with unread notifications selects and marks nothing',
  async ({closeReview}) => {
    const {router} = await openReviewOverPickPrompt()
    await act(async () => {
      await closeReview(router)
      await sleep(10)
    })
    const {location} = router.state
    expect(location.href).toBe('/notifications')
    expect(location.maskedLocation).toBeUndefined()
    expect(getPane()).toBeNull()
    expect(mockPaneMounts).toEqual([])
    expect(getPaneColumn().contains(getPickPrompt())).toBe(true)
    expect(mockPickPrompt.mounts).toBe(1)
  }
)

test('a navigation to the bare page after the review closed selects the newest unread again', async () => {
  const {router} = await openReviewOverPickPrompt()
  await act(async () => {
    await closeReviewWithCancel(router)
    await sleep(10)
  })
  await clickAndSettle(getRow('n1'))
  await goToBarePage(router)
  expect(router.state.location.href).toBe('/notifications?notification=n9')
  expect(mockPaneMounts).toEqual(['n1', 'n9'])
})

test('wires the Inbox tab and its panel to each other', async () => {
  await renderPage({isWide: false})
  const inboxTab = container.querySelector('[role=tab][aria-selected=true]')!
  const panel = container.querySelector('[role=tabpanel]')!
  expect(inboxTab.id).not.toBe('')
  expect(panel.getAttribute('aria-labelledby')).toBe(inboxTab.id)
  expect(inboxTab.getAttribute('aria-controls')).toBe(panel.id)
  expect(getListColumn().contains(panel)).toBe(true)
})

test('lists the rows as list items', async () => {
  await renderPage({isWide: false})
  const lists = Array.from(container.querySelectorAll('ul'))
  expect(lists.map((list) => list.querySelectorAll(':scope > li').length)).toEqual([2, 1])
  const items = container.querySelectorAll('ul > li')
  expect(items).toHaveLength(3)
  expect(Array.from(items).every((item) => item.querySelectorAll('a').length === 1)).toBe(true)
})

test('rows show unread first, then read', async () => {
  await renderPage({isWide: false})
  expect(getRowIds()).toEqual(['n2', 'n3', 'n1'])
})

test('reading a notification keeps its place, so J moves on to the next unread', async () => {
  const {router} = await renderPage({isWide: true})
  expect(router.state.location.href).toBe('/notifications?notification=n2')
  await changeInbox([
    makeNotification('n1', 'READ'),
    makeNotification('n2', 'READ'),
    makeNotification('n3', 'UNREAD')
  ])
  expect(getRowIds()).toEqual(['n2', 'n3', 'n1'])
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications?notification=n3')
})

test('a notification read in place loses its dot and leaves the Unread count', async () => {
  await renderPage({isWide: true})
  const getUnreadHeadingText = () => container.querySelector('[role=tabpanel] h2')!.textContent
  const isDotHidden = (id: string) => getRow(id).lastElementChild!.classList.contains('invisible')
  expect(getUnreadHeadingText()).toBe('Unread · 2')
  expect(isDotHidden('n2')).toBe(false)
  await changeInbox([
    makeNotification('n1', 'READ'),
    makeNotification('n2', 'READ'),
    makeNotification('n3', 'UNREAD')
  ])
  expect(getUnreadHeadingText()).toBe('Unread · 1')
  expect(isDotHidden('n2')).toBe(true)
  expect(getRow('n2').querySelector('.sr-only')).toBeNull()
  expect(isDotHidden('n3')).toBe(false)
})

test.each([
  {isWide: false, initialEntry: '/notifications'},
  {isWide: false, initialEntry: '/notifications?notification=n1'},
  {isWide: true, initialEntry: '/notifications'}
])(
  'keeps the page heading outside the list column when isWide=$isWide at $initialEntry',
  async ({isWide, initialEntry}) => {
    await renderPage({isWide, initialEntry})
    const headings = container.querySelectorAll('h1')
    expect(headings).toHaveLength(1)
    expect(headings[0]!.textContent).toBe('Notifications')
    expect(headings[0]!.classList.contains('sr-only')).toBe(true)
    expect(getListColumn().contains(headings[0]!)).toBe(false)
    expect(headings[0]!.closest('.hidden')).toBeNull()
  }
)

test('draws the pane in its frame with the J and K hint after it', async () => {
  await renderPage({isWide: true, initialEntry: '/notifications?notification=n1'})
  const hint = getHotkeyHint()!
  expect(hint.textContent).toBe('Press J and K to move through notifications.')
  const frame = getPane()!.parentElement!
  expect(frame).toBe(getPaneFrame())
  expect(frame.className).toBe(
    'mx-auto flex w-full max-w-180 flex-1 flex-col px-4 sidebar-left:px-8 pt-6 sidebar-left:pt-8 pb-12 sidebar-left:pb-16'
  )
  expect(hint.parentElement).toBe(frame)
  expect(frame.lastElementChild).toBe(hint)
  expect(getPane()!.compareDocumentPosition(hint)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
})

test('keeps the J and K hint mounted across a selection change', async () => {
  await renderPage({isWide: true, initialEntry: '/notifications?notification=n1'})
  const hint = getHotkeyHint()!
  await clickAndSettle(getRow('n3'))
  expect(getPane()!.getAttribute('data-pane')).toBe('n3')
  expect(mockPaneMounts).toEqual(['n1', 'n3'])
  expect(getHotkeyHint()).toBe(hint)
  expect(hint.isConnected).toBe(true)
})

test('draws no hint while nothing is selected', async () => {
  await renderPage({isWide: true, notifications: readNotifications})
  expect(getCaughtUpHeading()).toBeDefined()
  expect(getHotkeyHint()).toBeUndefined()
  expect(container.textContent).not.toContain('Press J and K')
})

test.each([
  {layout: 'below 1024 px', isWide: false},
  {layout: 'at 1024 px and wider', isWide: true}
])('J and K move through the Inbox rows by replace $layout', async ({isWide}) => {
  const {router} = await renderPage({isWide, initialEntry: '/notifications?notification=n2'})
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications?notification=n3')
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications?notification=n1')
  await pressLetterKey('k')
  expect(router.state.location.href).toBe('/notifications?notification=n3')
  expect(router.history.length).toBe(1)
  expect(getPane()!.getAttribute('data-pane')).toBe('n3')
})

test('below 1024 px J from the list pushes, and browser Back returns to the list with that row focused', async () => {
  const {router} = await renderPage({isWide: false})
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications?notification=n2')
  expect(router.history.length).toBe(2)
  expect(getPane()!.getAttribute('data-pane')).toBe('n2')
  await goBackWithBrowserBack(router)
  expect(router.state.location.href).toBe('/notifications')
  expect(getListColumn().classList.contains('hidden')).toBe(false)
  expect(getPane()).toBeNull()
  expect(document.activeElement).toBe(getRow('n2'))
})

test('at 1024 px and wider J from the pane’s action moves focus to the new row', async () => {
  await renderPage({isWide: true, initialEntry: '/notifications?notification=n2'})
  act(() => getPane()!.querySelector('button')!.focus())
  await pressLetterKey('j')
  expect(getPane()!.getAttribute('data-pane')).toBe('n3')
  expect(document.activeElement).toBe(getRow('n3'))
})

test('holding J marks only the notification it stops on', async () => {
  const unreadNotifications = ['n1', 'n2', 'n3', 'n4', 'n5'].map((id) =>
    makeNotification(id, 'UNREAD')
  )
  const {router} = await renderPage({
    isWide: true,
    notifications: unreadNotifications,
    initialEntry: '/notifications?notification=n1'
  })
  for (const nextId of ['n2', 'n3', 'n4', 'n5']) {
    await pressLetterKey('j')
    expect(router.state.location.href).toBe(`/notifications?notification=${nextId}`)
  }
  expect(mockPaneMounts).toEqual(['n1', 'n2', 'n3', 'n4', 'n5'])
  expect(mockExecute).not.toHaveBeenCalled()
  await act(async () => {
    await sleep(READ_DWELL_MS + 50)
  })
  expect(mockExecute).toHaveBeenCalledTimes(1)
  expect(mockExecute).toHaveBeenCalledWith({variables: {notificationId: 'n5', status: 'READ'}})
})

test.each([
  {going: 'with the Back link', goBack: goBackWithTheBackLink},
  {going: 'with browser Back', goBack: goBackWithBrowserBack}
])(
  'below 1024 px going back $going focuses the row that was open and scrolls it into view',
  async ({goBack}) => {
    const {router} = await renderPage({isWide: false})
    await clickAndSettle(getRow('n2'))
    expect(router.state.location.href).toBe('/notifications?notification=n2')
    scrollIntoViewMock.mockClear()
    await goBack(router)
    expect(router.state.location.href).toBe('/notifications')
    expect(getListColumn().classList.contains('hidden')).toBe(false)
    expect(document.activeElement).toBe(getRow('n2'))
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1)
    expect(scrollIntoViewMock).toHaveBeenCalledWith({block: 'nearest'})
    expect(scrollIntoViewMock.mock.contexts[0]).toBe(getRow('n2'))
  }
)

test('below 1024 px going back after the open notification left the Inbox moves no focus into the list', async () => {
  const {router} = await renderPage({isWide: false})
  await clickAndSettle(getRow('n2'))
  await changeInbox([makeNotification('n1', 'READ'), makeNotification('n3', 'UNREAD')])
  await goBackWithTheBackLink()
  expect(router.state.location.href).toBe('/notifications')
  expect(getListColumn().contains(document.activeElement)).toBe(false)
})

test('below 1024 px opening a row moves no focus to the list', async () => {
  await renderPage({isWide: false})
  await clickAndSettle(getRow('n2'))
  expect(scrollIntoViewMock).not.toHaveBeenCalled()
  expect(getListColumn().contains(document.activeElement)).toBe(false)
})

const getMarkAllReadButton = () =>
  Array.from(container.querySelectorAll('button')).find(
    ({textContent}) => textContent === 'Mark all read'
  )
const getSectionHeadings = () =>
  Array.from(container.querySelectorAll('[role=tabpanel] h2')).map(({textContent}) => textContent)
const getRowIdsBySection = () =>
  Object.fromEntries(
    Array.from(container.querySelectorAll('[role=tabpanel] ul')).map((list) => [
      document.getElementById(list.getAttribute('aria-labelledby')!)!.textContent,
      Array.from(list.querySelectorAll('[id^=notification-row-]')).map(({id}) =>
        id.replace('notification-row-', '')
      )
    ])
  )

test('a notification read somewhere else moves to Read at once', async () => {
  await renderPage({isWide: true})
  await changeInbox([
    makeNotification('n1', 'READ'),
    makeNotification('n2', 'READ'),
    makeNotification('n3', 'READ')
  ])
  expect(getRowIdsBySection()).toEqual({Unread: ['n2'], 'Read · last 30 days': ['n1', 'n3']})
})

test('J from an opened notification moves on to the next unread one, past one read somewhere else', async () => {
  const {router} = await renderPage({
    isWide: true,
    notifications: [
      makeNotification('n1', 'UNREAD'),
      makeNotification('n2', 'UNREAD'),
      makeNotification('n3', 'UNREAD'),
      makeNotification('n4', 'READ')
    ]
  })
  expect(router.state.location.href).toBe('/notifications?notification=n1')
  await changeInbox([
    makeNotification('n1', 'READ'),
    makeNotification('n2', 'READ'),
    makeNotification('n3', 'UNREAD'),
    makeNotification('n4', 'READ')
  ])
  expect(getRowIdsBySection()).toEqual({
    'Unread · 1': ['n1', 'n3'],
    'Read · last 30 days': ['n2', 'n4']
  })
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications?notification=n3')
})

type MarkAllReadCompletion = (response: object, errors: readonly {message: string}[] | null) => void

const allReadNotifications = [
  makeNotification('n1', 'READ'),
  makeNotification('n2', 'READ'),
  makeNotification('n3', 'READ')
]

const markAllReadAfterOpeningBoth = async () => {
  const {router} = await renderPage({isWide: true})
  await changeInbox([
    makeNotification('n1', 'READ'),
    makeNotification('n2', 'READ'),
    makeNotification('n3', 'UNREAD')
  ])
  expect(getRowIdsBySection()).toEqual({'Unread · 1': ['n2', 'n3'], 'Read · last 30 days': ['n1']})
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications?notification=n3')
  await clickAndSettle(getMarkAllReadButton()!)
  const markAllReadCalls = mockExecute.mock.calls.filter(([{variables}]) => 'before' in variables)
  expect(markAllReadCalls).toHaveLength(1)
  const [{variables, onCompleted}] = markAllReadCalls[0]!
  expect(variables).toEqual({before: '2026-12-03T10:00:00.001Z', status: 'READ'})
  return onCompleted as MarkAllReadCompletion
}

const runCompletion = (
  onCompleted: MarkAllReadCompletion,
  errors: readonly {message: string}[] | null
) => act(async () => onCompleted({}, errors))

test('Mark all read moves every row to Read once the marks land, before the rows turn read', async () => {
  const onCompleted = await markAllReadAfterOpeningBoth()
  await runCompletion(onCompleted, null)
  expect(getRowIdsBySection()).toEqual({
    'Unread · 1': ['n3'],
    'Read · last 30 days': ['n1', 'n2']
  })
  await changeInbox(allReadNotifications)
  expect(getSectionHeadings()).toEqual(['Read · last 30 days'])
  expect(getRowIdsBySection()).toEqual({'Read · last 30 days': ['n1', 'n2', 'n3']})
  expect(getMarkAllReadButton()).toBeUndefined()
})

test('Mark all read moves every row to Read once the marks land, after the rows turn read', async () => {
  const onCompleted = await markAllReadAfterOpeningBoth()
  await changeInbox(allReadNotifications)
  expect(getSectionHeadings()).toEqual(['Unread', 'Read · last 30 days'])
  expect(getRowIdsBySection()).toEqual({
    Unread: ['n2', 'n3'],
    'Read · last 30 days': ['n1']
  })
  await runCompletion(onCompleted, null)
  expect(getSectionHeadings()).toEqual(['Read · last 30 days'])
  expect(getRowIdsBySection()).toEqual({'Read · last 30 days': ['n1', 'n2', 'n3']})
  expect(getMarkAllReadButton()).toBeUndefined()
})

test('a failed Mark all read keeps the rows where they are', async () => {
  const onCompleted = await markAllReadAfterOpeningBoth()
  await runCompletion(onCompleted, [{message: 'nope'}])
  await changeInbox(allReadNotifications)
  expect(getRowIdsBySection()).toEqual({
    Unread: ['n2', 'n3'],
    'Read · last 30 days': ['n1']
  })
})

test('a wide arrival that reads the last unread notification leaves focus where it was', async () => {
  await renderPage({
    isWide: true,
    notifications: [makeNotification('n1', 'READ'), makeNotification('n2', 'UNREAD')]
  })
  expect(getMarkAllReadButton()).toBeDefined()
  await changeInbox([makeNotification('n1', 'READ'), makeNotification('n2', 'READ')])
  expect(getMarkAllReadButton()).toBeUndefined()
  expect(document.activeElement).toBe(document.body)
})

test('Mark all read hands focus to the Inbox tab once it goes away', async () => {
  const onCompleted = await markAllReadAfterOpeningBoth()
  act(() => getMarkAllReadButton()!.focus())
  await runCompletion(onCompleted, null)
  await changeInbox(allReadNotifications)
  expect(getMarkAllReadButton()).toBeUndefined()
  expect(document.activeElement).toBe(container.querySelector('[role=tab][aria-selected=true]'))
})

const searchableNotifications = [
  makeNotification('n1', 'READ', 'Maya Lopez'),
  makeNotification('n2', 'UNREAD', 'Ana Ruiz'),
  makeNotification('n3', 'UNREAD', 'Maya Chen')
]

const searchInbox = async (router: ReturnType<typeof createTestRouter>, query?: string) => {
  await act(async () => {
    await router.navigate({
      to: '/notifications',
      search: (prev) => ({...prev, q: query}),
      replace: true,
      state: keepNotificationsArrival
    })
    await sleep(10)
  })
}

const searchOverPickPrompt = async () => {
  const {router} = await renderPage({isWide: true, notifications: readNotifications})
  await changeInbox([makeNotification('n9', 'UNREAD', 'Maya Chen'), ...readNotifications])
  expect(getPaneColumn().contains(getPickPrompt())).toBe(true)
  await searchInbox(router, 'maya')
  return {router}
}

test('a search on a bare wide page selects and marks nothing', async () => {
  const {router} = await searchOverPickPrompt()
  expect(router.state.location.search).toEqual({q: 'maya'})
  expect(router.history.length).toBe(1)
  expect(getRowIds()).toEqual(['n9'])
  expect(getPaneColumn().contains(getPickPrompt())).toBe(true)
  expect(getPane()).toBeNull()
  await act(async () => {
    await sleep(400)
  })
  expect(mockExecute).not.toHaveBeenCalled()
  expect(mockPaneMounts).toEqual([])
})

test('the nav link after a search is a fresh arrival', async () => {
  const {router} = await searchOverPickPrompt()
  await goToBarePage(router)
  expect(router.state.location.href).toBe('/notifications?notification=n9')
  expect(getPane()!.getAttribute('data-pane')).toBe('n9')
  expect(mockPaneMounts).toEqual(['n9'])
})

test('a search typed while a notification is open keeps it open', async () => {
  const {router} = await renderPage({isWide: true, notifications: searchableNotifications})
  expect(router.state.location.href).toBe('/notifications?notification=n2')
  await searchInbox(router, 'maya')
  expect(router.state.location.search).toEqual({notification: 'n2', q: 'maya'})
  expect(router.history.length).toBe(1)
  expect(getRowIds()).toEqual(['n3', 'n1'])
  expect(getPane()!.getAttribute('data-pane')).toBe('n2')
  expect(mockPaneMounts).toEqual(['n2'])
})

test('opening the page on a search link is an arrival among the matches', async () => {
  const {router} = await renderPage({
    isWide: true,
    notifications: searchableNotifications,
    initialEntry: '/notifications?q=maya'
  })
  expect(router.state.location.search).toEqual({q: 'maya', notification: 'n3'})
  expect(router.history.length).toBe(1)
  expect(getPane()!.getAttribute('data-pane')).toBe('n3')
})

test('results keep their sections', async () => {
  await renderPage({
    isWide: false,
    notifications: searchableNotifications,
    initialEntry: '/notifications?q=maya'
  })
  expect(getRowIdsBySection()).toEqual({'Unread · 1': ['n3'], 'Read · last 30 days': ['n1']})
})

test('a held row hidden by a search is back in Unread when the search clears', async () => {
  const {router} = await renderPage({
    isWide: true,
    notifications: searchableNotifications,
    initialEntry: '/notifications?notification=n2&q=maya'
  })
  expect(getRowIds()).toEqual(['n3', 'n1'])
  await changeInbox([
    makeNotification('n1', 'READ', 'Maya Lopez'),
    makeNotification('n2', 'READ', 'Ana Ruiz'),
    makeNotification('n3', 'UNREAD', 'Maya Chen')
  ])
  await searchInbox(router)
  expect(router.state.location.search).toEqual({notification: 'n2'})
  expect(getRowIdsBySection()).toEqual({
    'Unread · 1': ['n2', 'n3'],
    'Read · last 30 days': ['n1']
  })
})

const getFilterToggle = () =>
  container.querySelector<HTMLButtonElement>('button[aria-label="Search and filter Inbox"]')!
const getSearchBox = () => container.querySelector<HTMLInputElement>('input[type=search]')!
const getSearchBoxCount = () => container.querySelectorAll('input[type=search]').length
const getUnreadHeading = () => getSectionHeadings().find((heading) => heading?.startsWith('Unread'))
const getInboxTabText = () => container.querySelector('[role=tab][aria-selected=true]')!.textContent

test('a search typed in the panel on a bare wide page selects and marks nothing', async () => {
  const {router} = await renderPage({isWide: true, notifications: readNotifications})
  await changeInbox([makeNotification('n9', 'UNREAD', 'Maya Chen'), ...readNotifications])
  expect(getPaneColumn().contains(getPickPrompt())).toBe(true)
  await clickAndSettle(getFilterToggle())
  expect(document.activeElement).toBe(getSearchBox())
  await act(async () => {
    typeIntoInput(getSearchBox(), 'maya ')
    await sleep(50)
  })
  expect(router.state.location.search).toEqual({q: 'maya'})
  expect(router.history.length).toBe(1)
  expect(getRowIds()).toEqual(['n9'])
  expect(getPaneColumn().contains(getPickPrompt())).toBe(true)
  expect(getPane()).toBeNull()
  expect(mockExecute).not.toHaveBeenCalled()
})

test('a live notification that doesn’t match the search stays hidden', async () => {
  await renderPage({
    isWide: false,
    notifications: searchableNotifications,
    initialEntry: '/notifications?q=maya'
  })
  expect(getRowIds()).toEqual(['n3', 'n1'])
  expect(getUnreadHeading()).toBe('Unread · 1')
  expect(getInboxTabText()).toBe('Inbox · 2 2 unread')
  await changeInbox([makeNotification('n4', 'UNREAD', 'Ana Ruiz'), ...searchableNotifications])
  expect(getRowIds()).toEqual(['n3', 'n1'])
  expect(getUnreadHeading()).toBe('Unread · 1')
  expect(getInboxTabText()).toBe('Inbox · 3 3 unread')
})

test('clearing the search on a bare wide page selects and marks nothing', async () => {
  const {router} = await renderPage({
    isWide: true,
    notifications: searchableNotifications,
    initialEntry: '/notifications?q=lopez'
  })
  expect(router.state.location.search).toEqual({q: 'lopez'})
  expect(getRowIds()).toEqual(['n1'])
  expect(getPaneColumn().contains(getPickPrompt())).toBe(true)
  const clearButton = Array.from(container.querySelectorAll('button')).find(
    ({textContent}) => textContent === 'Clear'
  )!
  await clickAndSettle(clearButton)
  expect(router.state.location.search).toEqual({})
  expect(router.history.length).toBe(1)
  expect(getRowIds()).toEqual(['n2', 'n3', 'n1'])
  expect(getPaneColumn().contains(getPickPrompt())).toBe(true)
  expect(getPane()).toBeNull()
  await act(async () => {
    await sleep(400)
  })
  expect(mockExecute).not.toHaveBeenCalled()
  expect(mockPaneMounts).toEqual([])
  expect(document.activeElement).toBe(getFilterToggle())
})

test('a filtered mark releases only the shown rows, with the panel open', async () => {
  const {router} = await renderPage({
    isWide: true,
    notifications: searchableNotifications,
    initialEntry: '/notifications?notification=n2&q=maya'
  })
  await clickAndSettle(getFilterToggle())
  expect(getSearchBox().value).toBe('maya')
  await changeInbox([
    makeNotification('n1', 'READ', 'Maya Lopez'),
    makeNotification('n2', 'READ', 'Ana Ruiz'),
    makeNotification('n3', 'UNREAD', 'Maya Chen')
  ])
  await clickAndSettle(getMarkAllReadButton()!)
  const markAllReadCalls = mockExecute.mock.calls.filter(
    ([{variables}]) => 'notificationIds' in variables
  )
  expect(markAllReadCalls).toHaveLength(1)
  const [{variables, onCompleted}] = markAllReadCalls[0]!
  expect(variables).toEqual({notificationIds: ['n3'], status: 'READ'})
  await runCompletion(onCompleted, null)
  await changeInbox([
    makeNotification('n1', 'READ', 'Maya Lopez'),
    makeNotification('n2', 'READ', 'Ana Ruiz'),
    makeNotification('n3', 'READ', 'Maya Chen')
  ])
  expect(getRowIdsBySection()).toEqual({'Read · last 30 days': ['n1', 'n3']})
  await act(async () => {
    typeIntoInput(getSearchBox(), '')
    await sleep(50)
  })
  expect(router.state.location.search).toEqual({notification: 'n2'})
  expect(getRowIdsBySection()).toEqual({Unread: ['n2'], 'Read · last 30 days': ['n1', 'n3']})
})

test.each([
  {panelState: 'closed', isPanelOpen: false},
  {panelState: 'open', isPanelOpen: true}
])(
  'the open notification reads as not found once the viewer leaves its team, with a search on and the panel $panelState',
  async ({isPanelOpen}) => {
    const {router} = await renderPage({
      isWide: true,
      notifications: searchableNotifications,
      initialEntry: '/notifications?q=maya'
    })
    if (isPanelOpen) await clickAndSettle(getFilterToggle())
    expect(getSearchBoxCount()).toBe(isPanelOpen ? 1 : 0)
    expect(getPane()!.getAttribute('data-pane')).toBe('n3')
    mockInbox.leftTeamNotificationIds = new Set(['n3'])
    await changeInbox(searchableNotifications.filter(({id}) => id !== 'n3'))
    expect(router.state.location.search).toEqual({q: 'maya', notification: 'n3'})
    expect(getPane()).toBeNull()
    expect(getPaneColumn().textContent).toContain('That notification was not found.')
    expect(getHotkeyHint()).toBeDefined()
  }
)

const cTeamScope: NotificationScope = {kind: 'team', option: {id: 't1', name: 'C Team'}}
const platformScope: NotificationScope = {kind: 'team', option: {id: 't2', name: 'Platform'}}
const roadmapScope: NotificationScope = {kind: 'page', option: {id: 'page:1', name: 'Roadmap'}}
const cTeamAndPlatformIds = new Set(['t1', 't2'])

const makeScopedNotification = (
  id: string,
  status: NotificationStatusEnum,
  scope: NotificationScope
) => ({...makeNotification(id, status), scope})

const scopedNotifications = [
  makeScopedNotification('n1', 'UNREAD', platformScope),
  makeScopedNotification('n2', 'UNREAD', cTeamScope),
  makeScopedNotification('n3', 'UNREAD', roadmapScope),
  makeScopedNotification('n4', 'READ', cTeamScope),
  makeScopedNotification('n5', 'UNREAD', cTeamScope)
]

const getButtonByText = (text: string) =>
  Array.from(container.querySelectorAll('button')).find(({textContent}) => textContent === text)!
const getScopeMenu = () => document.querySelector('[role=menu]')
const getScopeMenuItem = (name: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('[role=menuitemradio]')).find(
    ({textContent}) => textContent === name
  )!
const getFilteredByText = () =>
  Array.from(getListColumn().children).find(({textContent}) =>
    textContent?.startsWith('Filtered by')
  )?.textContent
const pickTeamInPanel = async (teamName: string) => {
  await clickAndSettle(getFilterToggle())
  await clickAndSettle(getButtonByText('Team'))
  expect(getScopeMenu()!.getAttribute('aria-label')).toBe('Teams')
  await clickAndSettle(getScopeMenuItem(teamName))
}

test('picking a team filters the list to it, keeps sections, and names it in Filtered by once the panel closes', async () => {
  const {router} = await renderPage({
    isWide: false,
    notifications: scopedNotifications,
    viewerTeamIds: cTeamAndPlatformIds
  })
  await pickTeamInPanel('C Team')
  expect(router.state.location.search).toEqual({about: 'team', teamId: 't1'})
  expect(getRowIdsBySection()).toEqual({
    'Unread · 2': ['n2', 'n5'],
    'Read · last 30 days': ['n4']
  })
  expect(container.querySelector('[role=status]')!.textContent).toBe('3 results')
  expect(getFilteredByText()).toBeUndefined()
  await clickAndSettle(getFilterToggle())
  expect(getFilteredByText()).toBe('Filtered by Team: C TeamClear')
  expect(getFilterToggle().querySelector('span[aria-hidden]')).not.toBeNull()
})

test('a scope change on a bare wide page is not an arrival', async () => {
  const {router} = await renderPage({
    isWide: true,
    notifications: readNotifications,
    viewerTeamIds: cTeamAndPlatformIds
  })
  await changeInbox([makeScopedNotification('n9', 'UNREAD', cTeamScope), ...readNotifications])
  expect(getPaneColumn().contains(getPickPrompt())).toBe(true)
  await pickTeamInPanel('C Team')
  expect(router.state.location.search).toEqual({about: 'team', teamId: 't1'})
  expect(router.history.length).toBe(1)
  expect(getRowIds()).toEqual(['n9'])
  expect(getPaneColumn().contains(getPickPrompt())).toBe(true)
  expect(getPane()).toBeNull()
  await act(async () => {
    await sleep(400)
  })
  expect(mockExecute).not.toHaveBeenCalled()
  expect(mockPaneMounts).toEqual([])
})

test('with a team picked, marks only that team’s unread notifications', async () => {
  await renderPage({
    isWide: true,
    notifications: scopedNotifications,
    viewerTeamIds: cTeamAndPlatformIds,
    initialEntry: '/notifications?about=team&teamId=t1'
  })
  expect(getRowIds()).toEqual(['n2', 'n5', 'n4'])
  await clickAndSettle(getMarkAllReadButton()!)
  const markAllReadCalls = mockExecute.mock.calls.filter(
    ([{variables}]) => 'notificationIds' in variables
  )
  expect(markAllReadCalls).toHaveLength(1)
  expect(markAllReadCalls[0]![0].variables).toEqual({notificationIds: ['n2', 'n5'], status: 'READ'})
})

test('removed from the picked team, the viewer sees every team, and nothing is selected or marked', async () => {
  const notificationsKeptAfterRemoval = [
    makeScopedNotification('n1', 'UNREAD', platformScope),
    makeScopedNotification('n3', 'UNREAD', roadmapScope),
    makeScopedNotification('n4', 'READ', cTeamScope)
  ]
  const {router} = await renderPage({
    isWide: true,
    notifications: [
      ...notificationsKeptAfterRemoval,
      makeScopedNotification('n5', 'READ', cTeamScope)
    ],
    viewerTeamIds: cTeamAndPlatformIds,
    initialEntry: '/notifications?about=team&teamId=t1'
  })
  expect(getRowIds()).toEqual(['n4', 'n5'])
  expect(getFilteredByText()).toBe('Filtered by Team: C TeamClear')
  mockInbox.viewerTeamIds = new Set(['t2'])
  await changeInbox(notificationsKeptAfterRemoval)
  expect(getRowIds()).toEqual(['n1', 'n4'])
  expect(getFilteredByText()).toBe('Filtered by TeamClear')
  await clickAndSettle(getFilterToggle())
  expect(getButtonByText('Team').getAttribute('aria-pressed')).toBe('true')
  const pickerTrigger = container.querySelector('button[aria-haspopup="menu"]')!
  expect(pickerTrigger.textContent).toBe('Team: All teams')
  expect(container.querySelector('button[aria-label="Show all teams"]')).toBeNull()
  await act(async () => {
    await sleep(400)
  })
  expect(router.state.location.search).toEqual({about: 'team', teamId: 't1'})
  expect(getPane()).toBeNull()
  expect(container.querySelector('[aria-current=page]')).toBeNull()
  expect(mockExecute).not.toHaveBeenCalled()
})

test('Clear search and filters resets search and scope', async () => {
  const {router} = await renderPage({
    isWide: false,
    notifications: scopedNotifications,
    viewerTeamIds: cTeamAndPlatformIds,
    initialEntry: '/notifications?q=zz&about=team&teamId=t1'
  })
  expect(getRowIds()).toEqual([])
  await clickAndSettle(getButtonByText('Clear search and filters'))
  expect(router.state.location.search).toEqual({})
  expect(router.state.location.searchStr).toBe('')
  expect(getRowIds()).toEqual(['n1', 'n2', 'n3', 'n5', 'n4'])
  expect(getFilteredByText()).toBeUndefined()
})

test('J and K stay inert while the scope picker is open', async () => {
  const {router} = await renderPage({
    isWide: true,
    notifications: scopedNotifications,
    viewerTeamIds: cTeamAndPlatformIds,
    initialEntry: '/notifications?notification=n2'
  })
  await clickAndSettle(getFilterToggle())
  await clickAndSettle(getButtonByText('Team'))
  expect(getScopeMenu()).not.toBeNull()
  expect(getRowIds()).toEqual(['n1', 'n2', 'n5', 'n4'])
  await pressLetterKey('j')
  expect(router.state.location.search).toEqual({notification: 'n2', about: 'team'})
  await pressLetterKey('k')
  expect(router.state.location.search).toEqual({notification: 'n2', about: 'team'})
  await act(async () => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true})
    )
    await sleep(60)
  })
  expect(getScopeMenu()).toBeNull()
  await pressLetterKey('j')
  expect(router.state.location.search).toEqual({notification: 'n5', about: 'team'})
})

const removalAt = (second: number) => new Date(Date.UTC(2026, 11, 3, 10, 0, second)).toISOString()
const makeRemoval = (id: string, second: number, teamName: string) =>
  makeInboxNotification(id, 'UNREAD', {
    createdAt: removalAt(second),
    searchText: `Dana Lee\n${teamName}`,
    scope: {kind: 'team', option: {id: `team-${teamName}`, name: teamName}},
    burstCandidate: {
      evictorId: 'user2',
      organizationId: 'org2',
      organizationName: 'Globex',
      teamName
    },
    notificationRef: {
      id,
      status: 'UNREAD',
      createdAt: removalAt(second)
    } as unknown as NotificationListRow_notification$key
  })
const designResearchOpsRemovals = () => [
  makeRemoval('k1', 30, 'Design'),
  makeRemoval('k2', 28, 'Research'),
  makeRemoval('k3', 26, 'Ops')
]

test('counts a burst once in the Unread heading, while the tab counts every notification', async () => {
  await renderPage({isWide: false, notifications: designResearchOpsRemovals()})
  expect(getRowIds()).toEqual(['k1'])
  expect(getSectionHeadings()).toEqual(['Unread · 1'])
  const inboxTab = container.querySelector('[role=tab][aria-selected=true]')!
  expect(inboxTab.querySelector('[aria-hidden]')!.textContent).toBe(' · 3')
})

test('a link to a burst member highlights the burst row and J moves past the burst', async () => {
  const {router} = await renderPage({
    isWide: true,
    notifications: [...designResearchOpsRemovals(), makeNotification('n4', 'UNREAD')],
    initialEntry: '/notifications?notification=k2'
  })
  expect(getRowIds()).toEqual(['k1', 'n4'])
  expect(getRow('k1').getAttribute('aria-current')).toBe('page')
  expect(getPane()!.getAttribute('data-pane')).toBe('k2')
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications?notification=n4')
  await pressLetterKey('k')
  expect(router.state.location.href).toBe('/notifications?notification=k1')
})

test('the pane gets the selected burst, which reads as one after the dwell', async () => {
  await renderPage({
    isWide: true,
    notifications: designResearchOpsRemovals(),
    initialEntry: '/notifications?notification=k3'
  })
  expect(mockPaneBurst.latest!.notificationIds).toEqual(['k1', 'k2', 'k3'])
  await act(async () => {
    await sleep(READ_DWELL_MS + 50)
  })
  expect(mockExecute).toHaveBeenCalledTimes(1)
  expect(mockExecute).toHaveBeenCalledWith({
    variables: {notificationIds: ['k1', 'k2', 'k3'], status: 'READ'}
  })
})

test('below 1024 px going back from a burst member focuses the burst row', async () => {
  const {router} = await renderPage({
    isWide: false,
    notifications: designResearchOpsRemovals(),
    initialEntry: '/notifications?notification=k2'
  })
  await goBackWithTheBackLink()
  expect(router.state.location.href).toBe('/notifications')
  expect(document.activeElement).toBe(getRow('k1'))
})

test('a removal that joins the open burst keeps its row, focus and selection', async () => {
  const {router} = await renderPage({
    isWide: true,
    notifications: [makeRemoval('k1', 30, 'Design'), makeRemoval('k2', 28, 'Research')],
    initialEntry: '/notifications?notification=k1'
  })
  const burstRow = getRow('k1')
  act(() => burstRow.focus())
  await changeInbox([
    makeRemoval('k0', 40, 'Ops'),
    makeRemoval('k1', 30, 'Design'),
    makeRemoval('k2', 28, 'Research')
  ])
  expect(getRowIds()).toEqual(['k0'])
  expect({
    isSameRow: getRow('k0') === burstRow,
    isFocused: document.activeElement === burstRow
  }).toEqual({isSameRow: true, isFocused: true})
  expect(getRow('k0').getAttribute('aria-current')).toBe('page')
  expect(router.state.location.href).toBe('/notifications?notification=k1')
  expect(mockPaneBurst.latest!.notificationIds).toEqual(['k0', 'k1', 'k2'])
})

const openBurstWithOldestAboutToLeave = () =>
  renderPage({
    isWide: true,
    notifications: [
      makeRemoval('k1', 30, 'Design'),
      makeRemoval('k2', -25, 'Research'),
      makeNotification('n4', 'UNREAD')
    ],
    initialEntry: '/notifications?notification=k1'
  })
const pushOldestOutOfBurst = () =>
  changeInbox([
    makeRemoval('k0', 40, 'Ops'),
    makeRemoval('k1', 30, 'Design'),
    makeRemoval('k2', -25, 'Research'),
    makeNotification('n4', 'UNREAD')
  ])

test('a removal that pushes the oldest out of the open burst moves focus with the selection', async () => {
  const {router} = await openBurstWithOldestAboutToLeave()
  act(() => getRow('k1').focus())
  await pushOldestOutOfBurst()
  expect(getRowIds()).toEqual(['k0', 'k2', 'n4'])
  const selectedRow = container.querySelector('[aria-current=page]')!
  expect(selectedRow.id).toBe('notification-row-k0')
  expect(document.activeElement!.id).toBe(selectedRow.id)
  expect(router.state.location.href).toBe('/notifications?notification=k1')
  expect(mockPaneBurst.latest!.notificationIds).toEqual(['k0', 'k1'])
})

test.each([
  {place: 'another row', getFocusTarget: () => getRow('n4')},
  {place: 'the pane', getFocusTarget: () => getPane()!.querySelector('button')!}
])(
  'a removal that pushes the oldest out of the open burst leaves focus on $place',
  async ({getFocusTarget}) => {
    await openBurstWithOldestAboutToLeave()
    const focusTarget = getFocusTarget()
    act(() => focusTarget.focus())
    await pushOldestOutOfBurst()
    expect(getRow('k0').getAttribute('aria-current')).toBe('page')
    expect(document.activeElement === focusTarget).toBe(true)
  }
)

test('browser Back from one burst to another leaves focus on the row it was on', async () => {
  const {router} = await renderPage({
    isWide: true,
    notifications: [
      makeRemoval('k1', 30, 'Design'),
      makeRemoval('k2', 28, 'Research'),
      makeRemoval('m1', -100, 'Sales'),
      makeRemoval('m2', -102, 'Support')
    ],
    initialEntry: '/notifications?notification=m1'
  })
  await act(async () => {
    await router.navigate({href: '/notifications?notification=k1'})
    await sleep(10)
  })
  act(() => getRow('k1').focus())
  await goBackWithBrowserBack(router)
  expect(getRow('m1').getAttribute('aria-current')).toBe('page')
  expect(document.activeElement === getRow('k1')).toBe(true)
})

describe('What’s new entries', () => {
  const unreadEntry = makeInboxWhatsNewEntry('WhatsNew:fixtureEntry', 'UNREAD')
  const olderReadEntry = makeInboxWhatsNewEntry('WhatsNew:olderEntry', 'READ', {
    createdAt: '2026-11-20T10:00:00'
  })

  afterEach(() => {
    mockWhatsNew.entries = []
  })

  test('J moves from a What’s new entry into the notifications and writes the right param', async () => {
    mockWhatsNew.entries = [unreadEntry, olderReadEntry]
    const {router} = await renderPage({
      isWide: false,
      initialEntry: '/notifications?whatsNew=WhatsNew:fixtureEntry'
    })
    await pressLetterKey('j')
    expect(router.state.location.search).toEqual({notification: 'n2'})
    expect(router.history.length).toBe(1)
    expect(getPane()!.getAttribute('data-pane')).toBe('n2')
  })

  test('J and K from an entry under Read start from its place', async () => {
    mockWhatsNew.entries = [unreadEntry, olderReadEntry]
    const {router} = await renderPage({
      isWide: false,
      initialEntry: '/notifications?whatsNew=WhatsNew:olderEntry'
    })
    await pressLetterKey('k')
    expect(router.state.location.search).toEqual({notification: 'n1'})
    await pressLetterKey('j')
    expect(router.state.location.href).toBe('/notifications?whatsNew=WhatsNew%3AolderEntry')
    expect(router.state.location.search).toEqual({whatsNew: 'WhatsNew:olderEntry'})
    expect(router.history.length).toBe(1)
    expect(mockWhatsNewPaneMounts).toEqual(['WhatsNew:olderEntry', 'WhatsNew:olderEntry'])
  })

  test('selecting a What’s new card still writes whatsNew', async () => {
    mockWhatsNew.entries = [unreadEntry]
    const {router} = await renderPage({
      isWide: false,
      initialEntry: '/notifications?notification=n2'
    })
    await pressLetterKey('k')
    expect(router.state.location.search).toEqual({whatsNew: 'WhatsNew:fixtureEntry'})
    expect(mockWhatsNewPaneMounts).toEqual(['WhatsNew:fixtureEntry'])
    expect(getPane()).toBeNull()
  })

  test('an unread entry shows the pick prompt, not caught up', async () => {
    mockWhatsNew.entries = [unreadEntry]
    const {router} = await renderPage({isWide: true, notifications: readNotifications})
    expect(router.state.location.href).toBe('/notifications')
    expect(getPaneColumn().contains(getPickPrompt())).toBe(true)
    expect(getCaughtUpHeading()).toBeUndefined()
  })

  test('arrival never selects an entry', async () => {
    mockWhatsNew.entries = [unreadEntry]
    const {router} = await renderPage({isWide: true, notifications: readNotifications})
    expect(router.state.location.href).toBe('/notifications')
    expect(router.history.length).toBe(1)
    expect(mockWhatsNewPaneMounts).toEqual([])
    expect(getPane()).toBeNull()
  })
})

describe('support conversations', () => {
  const unreadConversation = makeInboxSupportThread('supportThread1', {
    unreadCount: 2,
    searchText: 'Trial extension\nDone. Your trial is extended to Dec 14.\nMaya\nAcme'
  })
  const getSupportThreadPane = () => container.querySelector('[data-support-thread-pane]')

  afterEach(() => {
    mockSupport.threads = []
    mockSupport.unreadMessageCount = 0
    mockWhatsNew.entries = []
  })

  test('the pick prompt, not caught-up, while a conversation is unread', async () => {
    mockSupport.threads = [unreadConversation]
    mockSupport.unreadMessageCount = 2
    await renderPage({isWide: true, notifications: readNotifications})
    expect(getPaneColumn().contains(getPickPrompt())).toBe(true)
    expect(getCaughtUpHeading()).toBeUndefined()
  })

  test('arrival never opens a conversation', async () => {
    mockSupport.threads = [unreadConversation]
    mockSupport.unreadMessageCount = 2
    const {router} = await renderPage({isWide: true, notifications: readNotifications})
    expect(router.state.location.href).toBe('/notifications')
    expect(router.history.length).toBe(1)
    expect(getSupportThreadPane()).toBeNull()
    expect(getRow('supportThread1').getAttribute('aria-current')).toBeNull()
  })

  test('Mark all read hides when only conversations and entries are unread, and never sends a conversation id', async () => {
    mockSupport.threads = [unreadConversation]
    mockSupport.unreadMessageCount = 2
    mockWhatsNew.entries = [makeInboxWhatsNewEntry('WhatsNew:fixtureEntry', 'UNREAD')]
    await renderPage({isWide: false, notifications: readNotifications})
    expect(getRowIds()).toContain('supportThread1')
    expect(getMarkAllReadButton()).toBeUndefined()
    await act(async () => root.unmount())
    root = createRoot(container)
    const {router} = await renderPage({
      isWide: false,
      notifications: [makeNotification('n9', 'UNREAD', 'Maya trial notes'), ...readNotifications]
    })
    await searchInbox(router, 'trial')
    expect(getRowIds()).toEqual(['supportThread1', 'n9'])
    await clickAndSettle(getMarkAllReadButton()!)
    const markAllReadCalls = mockExecute.mock.calls.filter(
      ([{variables}]) => 'notificationIds' in variables
    )
    expect(markAllReadCalls).toHaveLength(1)
    expect(markAllReadCalls[0]![0].variables).toEqual({notificationIds: ['n9'], status: 'READ'})
  })

  test('J and K move between a pinned conversation and the notifications', async () => {
    mockSupport.threads = [unreadConversation]
    const {router} = await renderPage({
      isWide: false,
      initialEntry: '/notifications?supportThread=supportThread1'
    })
    expect(getSupportThreadPane()!.getAttribute('data-support-thread-pane')).toBe('supportThread1')
    expect(getRow('supportThread1').getAttribute('aria-current')).toBe('page')
    await pressLetterKey('j')
    expect(router.state.location.search).toEqual({notification: 'n2'})
    await pressLetterKey('k')
    expect(router.state.location.search).toEqual({supportThread: 'supportThread1'})
    expect(router.history.length).toBe(1)
  })
})

describe('starting a support conversation', () => {
  const acme: SupportStartOrg = {id: 'org-acme', name: 'Acme'}
  const globex: SupportStartOrg = {id: 'org-globex', name: 'Globex'}
  const newConversationEntry = '/notifications?supportThread=new'
  const getNewThreadPane = () => container.querySelector('[data-support-new-thread-pane]')
  const getSupportThreadPane = () => container.querySelector('[data-support-thread-pane]')

  beforeEach(() => {
    Object.assign(happyWindow, {
      __ACTION__: {SUPPORT_EMAIL_ENABLED: false, SUPPORT_EMAIL_ADDRESS: 'support@parabol.co'}
    })
  })

  afterEach(() => {
    mockStartOrgs.orgs = []
    Reflect.deleteProperty(happyWindow, '__ACTION__')
  })

  const getMessageParabol = () =>
    Array.from(getListColumn().querySelectorAll('a')).find(
      ({textContent}) => textContent === 'Message Parabol'
    )

  test('the list column ends with Message Parabol, for the start orgs the page found', async () => {
    mockStartOrgs.orgs = [acme]
    await renderPage({isWide: true})
    expect(getMessageParabol()).toBeDefined()
    expect(getListColumn().lastElementChild).toBe(getMessageParabol()!.parentElement)
  })

  test('without a start org the list column has no foot', async () => {
    await renderPage({isWide: true})
    expect(getMessageParabol()).toBeUndefined()
  })

  test('mounts the new conversation with the start orgs, and asks the server for no thread', async () => {
    mockStartOrgs.orgs = [acme, globex]
    const {router} = await renderPage({isWide: true, initialEntry: newConversationEntry})
    expect(getPaneColumn().contains(getNewThreadPane())).toBe(true)
    expect(getNewThreadPane()!.getAttribute('data-support-new-thread-pane')).toBe(
      'org-acme,org-globex'
    )
    expect(getSupportThreadPane()).toBeNull()
    expect(getPane()).toBeNull()
    expect(router.state.location.search).toEqual({supportThread: 'new'})
    expect(router.history.length).toBe(1)
  })

  test('draws no J and K hint, so its composer ends the pane', async () => {
    mockStartOrgs.orgs = [acme]
    await renderPage({isWide: true, initialEntry: newConversationEntry})
    expect(getHotkeyHint()).toBeUndefined()
    expect(getPaneFrame().lastElementChild).toBe(getNewThreadPane())
  })

  test('opens the detail column on a phone and goes back to the list', async () => {
    mockStartOrgs.orgs = [acme]
    const {router} = await renderPage({isWide: false, initialEntry: newConversationEntry})
    expect(getPaneColumn().classList.contains('hidden')).toBe(false)
    expect(getListColumn().classList.contains('hidden')).toBe(true)
    await goBackWithTheBackLink()
    expect(router.state.location.href).toBe('/notifications')
    expect(getListColumn().classList.contains('hidden')).toBe(false)
  })

  test('arrival leaves the new conversation alone', async () => {
    mockStartOrgs.orgs = [acme]
    const {router} = await renderPage({isWide: true, initialEntry: newConversationEntry})
    expect(router.state.location.search).toEqual({supportThread: 'new'})
    expect(getPane()).toBeNull()
    expect(mockPaneMounts).toEqual([])
  })

  test('without a start org, shows That conversation was not found.', async () => {
    const {router} = await renderPage({isWide: true, initialEntry: newConversationEntry})
    expect(getPaneColumn().textContent).toContain('That conversation was not found.')
    expect(getNewThreadPane()).toBeNull()
    expect(getSupportThreadPane()).toBeNull()
    expect(router.state.location.search).toEqual({supportThread: 'new'})
  })
})
