import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PageAccessGrantedPane_notification$key} from '../../../../__generated__/PageAccessGrantedPane_notification.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {HOUR} from '../../../../utils/date/relativeDate'
import sleep from '../../../../utils/sleep'
import type {NotificationContentRender} from '../../content/NotificationContent'
import PageAccessGrantedPane from '../PageAccessGrantedPane'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../content/NotificationContentPicker', () => ({
  __esModule: true,
  default: ({notification, children}: {notification: never; children: NotificationContentRender}) =>
    jest
      .requireActual('react')
      .createElement(jest.requireActual('../../content/PageAccessGrantedContent').default, {
        notification,
        children
      })
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../PagePreviewCard', () => ({
  __esModule: true,
  default: ({aside, children}: {aside: ReactNode; children: ReactNode}) => {
    const {createElement} = jest.requireActual('react')
    return createElement(
      'div',
      {'data-preview-card': ''},
      createElement('div', {'data-card-aside': ''}, aside),
      children
    )
  }
}))
jest.mock('../NotificationPageExcerptRoot', () => ({
  __esModule: true,
  default: ({notificationId}: {notificationId: string}) =>
    jest.requireActual('react').createElement('div', {'data-excerpt-for': notificationId})
}))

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

const roadmapPage = {id: 'page:7', title: 'Roadmap', isSyncedBlock: false}

const renderPane = async (access: object, sharedPage: object = roadmapPage) => {
  const notification = {
    id: 'notification1',
    createdAt: new Date(Date.now() - 2 * HOUR).toISOString(),
    ownerName: 'Ana Lopez',
    ownerPicture: null,
    role: 'commenter',
    page: {...sharedPage, access}
  } as unknown as PageAccessGrantedPane_notification$key
  const router = createTestRouter({
    routes: {'/notifications': <PageAccessGrantedPane notification={notification} />},
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

const previewCard = () => container.querySelector('[data-preview-card]')
const roleChip = () => container.querySelector('[data-card-aside]')!.firstElementChild!
const excerpt = () => container.querySelector('[data-excerpt-for]')
const viewPageLink = () =>
  Array.from(container.querySelectorAll('a')).find(({textContent}) => textContent === 'View page')

test("shows the Page with the viewer's role and its excerpt", async () => {
  await renderPane({viewer: 'commenter', public: null})
  const pageSection = container.querySelector('section')!
  expect(pageSection.querySelector('h3')!.textContent).toBe('The page')
  expect(pageSection.contains(previewCard())).toBe(true)
  expect(roleChip().textContent).toBe('Can comment')
  expect(roleChip().className.split(' ')).toEqual(
    expect.arrayContaining(['ml-0', 'bg-surface-well', 'text-fg-primary'])
  )
  expect(previewCard()!.contains(excerpt())).toBe(true)
  expect(excerpt()!.getAttribute('data-excerpt-for')).toBe('notification1')
  expect(viewPageLink()!.getAttribute('href')).toBe('/pages/roadmap-7')
})

test('the chip names the role the viewer has now', async () => {
  await renderPane({viewer: 'editor', public: null})
  expect(container.querySelector('h2')!.textContent).toBe(
    'Ana Lopez invited you to comment on the page Roadmap'
  )
  expect(roleChip().textContent).toBe('Can edit')
})

test("shows the title and a lock, and nothing to act on, once the Page can't be opened", async () => {
  await renderPane({viewer: null, public: null})
  expect(previewCard()).toBeNull()
  expect(excerpt()).toBeNull()
  const pageSection = container.querySelector('section')!
  expect(pageSection.querySelector('h3')!.textContent).toBe('The page')
  expect(pageSection.textContent).toBe('The pageRoadmap · You no longer have access to this Page')
  expect(pageSection.querySelector("svg[aria-hidden='true']")).not.toBeNull()
  expect(container.querySelector('a, button')).toBeNull()
  expect(container.textContent).not.toContain('View page')
})

test('a synced block the viewer lost reads Synced block beside the lock', async () => {
  await renderPane({viewer: null, public: null}, {id: 'page:9', title: null, isSyncedBlock: true})
  expect(container.querySelector('section')!.textContent).toBe(
    'The pageSynced block · You no longer have access to this Page'
  )
})

test('a Page still open through its public link keeps its card', async () => {
  await renderPane({viewer: null, public: 'viewer'})
  expect(roleChip().textContent).toBe('Can view')
  expect(excerpt()).not.toBeNull()
  expect(viewPageLink()).toBeDefined()
})

test('shows the time alone under the sentence', async () => {
  await renderPane({viewer: 'commenter', public: null})
  expect(container.querySelector('h2 + p')!.textContent).toBe('2 hours ago')
})
