import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act, type ComponentProps} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationGenericPane_notification$key} from '../../../../__generated__/NotificationGenericPane_notification.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {CALLOUT_TONE_STYLES} from '../../../../tiptap/extensions/callout/calloutToneStyles'
import {HOUR} from '../../../../utils/date/relativeDate'
import sleep from '../../../../utils/sleep'
import type {NotificationContent} from '../../content/NotificationContent'
import NotificationGenericPane from '../NotificationGenericPane'

let mockContent: NotificationContent
let mockContentBurst: unknown

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../content/NotificationContentPicker', () => ({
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
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../../../../ui/Avatar/AvatarImage', () => ({
  AvatarImage: ({src, alt}: {src?: string; alt?: string}) =>
    jest.requireActual('react').createElement('img', {src, alt})
}))

const openDiscussionContent: NotificationContent = {
  avatar: {kind: 'person', picture: null},
  message: (
    <>
      <b>Maya</b> mentioned you in a discussion in <b>Retro</b>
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

type PaneSlots = Omit<ComponentProps<typeof NotificationGenericPane>, 'notification'>

const renderPane = async (
  content: NotificationContent = openDiscussionContent,
  slots: PaneSlots = {}
) => {
  mockContent = content
  const notification = {
    id: 'notification1',
    createdAt: new Date(Date.now() - 2 * HOUR).toISOString()
  } as unknown as NotificationGenericPane_notification$key
  const router = createTestRouter({
    routes: {'/notifications': <NotificationGenericPane notification={notification} {...slots} />},
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

const mainActions = () => container.querySelectorAll('.bg-surface-cta')

test('shows the header sentence, place and time, and the main action', async () => {
  await renderPane()
  const heading = container.querySelector('h2')!
  expect(heading.textContent).toBe('Maya mentioned you in a discussion in Retro')
  expect(heading.querySelectorAll('b')).toHaveLength(2)
  expect(container.querySelector('p')!.textContent).toBe('C Team · 2 hours ago')
  expect(mainActions()).toHaveLength(1)
  expect(mainActions()[0]!.textContent).toBe('Open discussion')
  expect(container.querySelector('[role=status]')).toBeNull()
})

test('shows the time alone when the notification has no place', async () => {
  await renderPane({...openDiscussionContent, place: null})
  expect(container.querySelector('p')!.textContent).toBe('2 hours ago')
})

test('shows no action for an informational type', async () => {
  await renderPane({...openDiscussionContent, action: null})
  expect(container.querySelector('h2')).not.toBeNull()
  expect(mainActions()).toHaveLength(0)
  expect(container.querySelector('a, button')).toBeNull()
})

test('a resolved label replaces the action with the resolved line', async () => {
  await renderPane({...openDiscussionContent, resolvedLabel: 'Marked done'})
  const resolvedLine = container.querySelector('[role=status]')!
  expect(resolvedLine.textContent).toBe('Marked done')
  expect(resolvedLine.className).toContain(CALLOUT_TONE_STYLES.tip.frameClass)
  expect(resolvedLine.className).toContain('text-fg-primary')
  expect(resolvedLine.querySelector('svg')!.getAttribute('class')).toContain(
    CALLOUT_TONE_STYLES.tip.iconClass
  )
  expect(mainActions()).toHaveLength(0)
  expect(container.textContent).not.toContain('Open discussion')
  expect(resolvedLine.compareDocumentPosition(container.querySelector('h2')!)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING
  )
})

test("the resolved line says the pane's sentence when there is one", async () => {
  await renderPane({
    ...openDiscussionContent,
    resolvedLabel: 'Responded',
    resolvedSentence: 'You’ve responded. Results show when it closes.'
  })
  expect(container.querySelector('[role=status]')!.textContent).toBe(
    'You’ve responded. Results show when it closes.'
  )
  expect(mainActions()).toHaveLength(0)
})

const seeMoreLink = <a href='/x'>See more</a>
const secondaryActions = () => container.querySelectorAll("a[href='/x']")

test('draws a second action after the main one', async () => {
  await renderPane(openDiscussionContent, {secondaryAction: seeMoreLink})
  const mainAction = mainActions()[0]!
  const secondaryAction = secondaryActions()[0]!
  expect(mainAction.textContent).toBe('Open discussion')
  expect(secondaryAction.textContent).toBe('See more')
  expect(secondaryAction.parentElement).toBe(mainAction.parentElement)
  expect(mainAction.compareDocumentPosition(secondaryAction)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
})

test('keeps the second action when the notification is resolved, and drops the main one', async () => {
  await renderPane(
    {...openDiscussionContent, resolvedLabel: 'Marked done'},
    {secondaryAction: seeMoreLink}
  )
  expect(container.querySelector('[role=status]')!.textContent).toBe('Marked done')
  expect(secondaryActions()).toHaveLength(1)
  expect(secondaryActions()[0]!.textContent).toBe('See more')
  expect(secondaryActions()[0]!.parentElement!.className).toContain('sidebar-left:pl-14')
  expect(mainActions()).toHaveLength(0)
  expect(container.textContent).not.toContain('Open discussion')
})

test("draws the pane's own main action in place of the content's", async () => {
  await renderPane(openDiscussionContent, {
    mainAction: <button type='button'>Add to 2 teams</button>,
    secondaryAction: seeMoreLink
  })
  const buttons = container.querySelectorAll('button')
  expect(buttons).toHaveLength(1)
  const paneMainAction = buttons[0]!
  expect(paneMainAction.textContent).toBe('Add to 2 teams')
  expect(paneMainAction.parentElement!.className).toContain('sidebar-left:pl-14')
  expect(paneMainAction.compareDocumentPosition(secondaryActions()[0]!)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING
  )
  expect(mainActions()).toHaveLength(0)
  expect(container.textContent).not.toContain('Open discussion')
})

test("drops the pane's own main action once resolved", async () => {
  await renderPane(
    {...openDiscussionContent, resolvedLabel: 'Kai Tanaka joined C Team'},
    {mainAction: <button type='button'>Add to 2 teams</button>, secondaryAction: seeMoreLink}
  )
  expect(container.querySelector('[role=status]')!.textContent).toBe('Kai Tanaka joined C Team')
  expect(container.querySelectorAll('button')).toHaveLength(0)
  expect(container.textContent).not.toContain('Add to 2 teams')
  expect(mainActions()).toHaveLength(0)
  expect(secondaryActions()).toHaveLength(1)
  expect(secondaryActions()[0]!.parentElement!.className).toContain('sidebar-left:pl-14')
})

test('draws no main action when the pane passes null', async () => {
  await renderPane(openDiscussionContent, {mainAction: null})
  expect(container.querySelector('h2')).not.toBeNull()
  expect(mainActions()).toHaveLength(0)
  expect(container.querySelector('a, button')).toBeNull()
  expect(container.querySelector('.sidebar-left\\:pl-14')).toBeNull()
})

test("shows the pane's own place under the sentence", async () => {
  await renderPane(openDiscussionContent, {place: 'You’re the facilitator'})
  expect(container.querySelector('p')!.textContent).toBe('You’re the facilitator · 2 hours ago')
})

test('shows the time alone when the pane has no place', async () => {
  await renderPane(openDiscussionContent, {place: null})
  expect(container.querySelector('p')!.textContent).toBe('2 hours ago')
})

test('draws its object and context after the actions', async () => {
  await renderPane(openDiscussionContent, {
    children: <section aria-label='Meeting'>Meeting card</section>
  })
  const objectSection = container.querySelector('section')!
  expect(objectSection.textContent).toBe('Meeting card')
  expect(mainActions()[0]!.parentElement!.compareDocumentPosition(objectSection)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING
  )
})

test('hands its burst to its content', async () => {
  const designAndOps = {notificationIds: ['k1', 'k2'], unreadIds: [], teamNames: ['Design', 'Ops']}
  await renderPane(openDiscussionContent, {burst: designAndOps})
  expect(mockContentBurst).toBe(designAndOps)
})
