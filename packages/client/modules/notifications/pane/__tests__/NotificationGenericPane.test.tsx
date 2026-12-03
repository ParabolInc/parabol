import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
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

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../content/NotificationContentPicker', () => ({
  __esModule: true,
  default: ({children}: {children: (content: NotificationContent) => unknown}) =>
    children(mockContent)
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

interface RenderOptions {
  type?: string
  content?: NotificationContent
}

const renderPane = async ({
  type = 'DISCUSSION_MENTIONED',
  content = openDiscussionContent
}: RenderOptions = {}) => {
  mockContent = content
  const notification = {
    id: 'notification1',
    type,
    createdAt: new Date(Date.now() - 2 * HOUR).toISOString()
  } as unknown as NotificationGenericPane_notification$key
  const router = createTestRouter({
    routes: {'/notifications': <NotificationGenericPane notification={notification} />},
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
  await renderPane({content: {...openDiscussionContent, place: null}})
  expect(container.querySelector('p')!.textContent).toBe('2 hours ago')
})

test('shows no action for an informational type', async () => {
  await renderPane({type: 'KICKED_OUT', content: {...openDiscussionContent, action: null}})
  expect(container.querySelector('h2')).not.toBeNull()
  expect(mainActions()).toHaveLength(0)
  expect(container.querySelector('a, button')).toBeNull()
})

test('a resolved label replaces the action with the resolved line', async () => {
  await renderPane({content: {...openDiscussionContent, resolvedLabel: 'Marked done'}})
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

test("shows the not-found line for a type the page can't show", async () => {
  await renderPane({type: 'MENTIONED'})
  expect(container.textContent).toBe('That notification was not found.')
  expect(container.querySelector('h2')).toBeNull()
  expect(mainActions()).toHaveLength(0)
})
