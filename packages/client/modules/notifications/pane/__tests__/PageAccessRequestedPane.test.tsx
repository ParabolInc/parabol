import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import ms from 'ms'
import {act, type ReactNode, useState} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PageAccessRequestedPane_notification$key} from '../../../../__generated__/PageAccessRequestedPane_notification.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import PAGE_ACCESS_REQUEST_DAYS from '../../../../shared/pageAccessRequestDays'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import type {NotificationContentRender} from '../../content/NotificationContent'
import PageAccessRequestedPane from '../PageAccessRequestedPane'

const mockAnswerPageAccessRequest = jest.fn()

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
      .createElement(jest.requireActual('../../content/PageAccessRequestedContent').default, {
        notification,
        children
      })
}))
jest.mock('../../useAnswerPageAccessRequest', () => ({
  __esModule: true,
  default: () => [mockAnswerPageAccessRequest, false]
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
jest.mock('../PageSharedWith', () => ({
  __esModule: true,
  default: ({page}: {page: {id: string}}) =>
    jest.requireActual('react').createElement('span', {'data-shared-with': page.id})
}))
jest.mock('../NotificationPageExcerptRoot', () => ({
  __esModule: true,
  default: ({notificationId}: {notificationId: string}) =>
    jest.requireActual('react').createElement('div', {'data-excerpt-for': notificationId})
}))
jest.mock('../PageAccessRequestButtons', () => ({
  __esModule: true,
  default: ({pageId, requesterId}: {pageId: string; requesterId: string}) => {
    const {createElement} = jest.requireActual('react')
    return createElement(
      'div',
      {'data-answer-buttons': `${pageId} ${requesterId}`},
      createElement('button', {type: 'button'}, 'Deny')
    )
  }
}))

const frozenNow = new Date('2026-06-04T12:00:00').getTime()

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
  jest.spyOn(Date, 'now').mockReturnValue(frozenNow)
})

afterAll(async () => {
  jest.restoreAllMocks()
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockAnswerPageAccessRequest.mockReset()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const rileyRequest = {
  reason: 'I’m drafting the Q4 budget',
  user: {id: 'user:riley', email: 'riley@acme.co'}
}
const pendingAccess = {viewer: 'owner', public: null, pendingRequests: [rileyRequest], users: []}
const answeredAccess = {...pendingAccess, pendingRequests: []}

const makeNotification = (pageChanges: object, requestChanges: object = {}) =>
  ({
    id: 'notification1',
    createdAt: '2026-06-04T07:00:00',
    name: 'Riley Chen',
    email: 'riley@acme.co',
    picture: null,
    role: 'viewer',
    ...requestChanges,
    page: {
      id: 'page:9',
      title: 'Q4 plan',
      isSyncedBlock: false,
      deletedAt: null,
      access: pendingAccess,
      ...pageChanges
    }
  }) as unknown as PageAccessRequestedPane_notification$key

let answerShownRequest: (answeredAccess: object) => void = () => {}

const RequestPaneAnsweredLive = () => {
  const [access, setAccess] = useState<object>(pendingAccess)
  answerShownRequest = setAccess
  return <PageAccessRequestedPane notification={makeNotification({access})} />
}

const renderInRouter = async (element: ReactNode) => {
  const router = createTestRouter({
    routes: {'/notifications': element},
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

const renderPane = (pageChanges: object, requestChanges: object = {}) =>
  renderInRouter(
    <PageAccessRequestedPane notification={makeNotification(pageChanges, requestChanges)} />
  )

const sectionLabels = () =>
  Array.from(container.querySelectorAll('section h3'), (h3) => h3.textContent)
const answerButtons = () => container.querySelector('[data-answer-buttons]')
const previewCard = () => container.querySelector('[data-preview-card]')
const excerpt = () => container.querySelector('[data-excerpt-for]')
const resolvedLine = () => container.querySelector('[role="status"]')
const sharingSettingsLink = () =>
  Array.from(container.querySelectorAll('a')).find(
    ({textContent}) => textContent === 'Sharing settings'
  )

test('a pending request shows the note, Grant edit instead and Deny, and the Page with who it is shared with', async () => {
  await renderPane({})
  expect(sectionLabels()).toEqual(['Their note', 'The page'])
  const [noteSection, pageSection] = Array.from(container.querySelectorAll('section'))
  expect(noteSection!.querySelector('p')!.textContent).toBe('“I’m drafting the Q4 budget”')
  expect(container.querySelector('button')!.textContent).toBe('Grant view')
  expect(answerButtons()!.getAttribute('data-answer-buttons')).toBe('page:9 user:riley')
  expect(pageSection!.contains(previewCard())).toBe(true)
  expect(
    container
      .querySelector('[data-card-aside] [data-shared-with]')!
      .getAttribute('data-shared-with')
  ).toBe('page:9')
  expect(previewCard()!.contains(excerpt())).toBe(true)
  expect(excerpt()!.getAttribute('data-excerpt-for')).toBe('notification1')
  expect(sharingSettingsLink()).toBeUndefined()
})

test('a pending request without a note shows only the Page', async () => {
  await renderPane({access: {...pendingAccess, pendingRequests: [{...rileyRequest, reason: null}]}})
  expect(sectionLabels()).toEqual(['The page'])
  expect(answerButtons()).not.toBeNull()
})

test('says who asked, by email, under the sentence', async () => {
  await renderPane({})
  expect(container.querySelector('h2 + p')!.textContent).toBe('riley@acme.co · 5 hours ago')
})

test.each([
  [
    'granted',
    {...answeredAccess, users: [{role: 'viewer', user: {email: 'riley@acme.co'}}]},
    'Riley Chen can now view Q4 plan'
  ],
  ['denied', answeredAccess, 'This request was handled']
])(
  'once answered, offers Sharing settings and no longer shows the note (%s)',
  async (_answer, access, resolvedSentence) => {
    await renderPane({access})
    expect(resolvedLine()!.textContent).toBe(resolvedSentence)
    expect(sharingSettingsLink()!.getAttribute('href')).toBe('/pages/q4-plan-9?share=')
    expect(answerButtons()).toBeNull()
    expect(sectionLabels()).toEqual(['The page'])
  }
)

test.each([
  ['a former owner', {viewer: 'editor'}, {}, false],
  ['an owner of a Page in the trash', {}, {deletedAt: '2026-06-04T09:00:00'}, false],
  ['a current owner', {}, {}, true]
])(
  'a granted request offers Sharing settings only to an owner of a Page outside the trash (%s)',
  async (_viewerCase, accessChanges, pageChanges, offersSharingSettings) => {
    const grantedAccess = {
      ...answeredAccess,
      users: [{role: 'viewer', user: {email: 'riley@acme.co'}}],
      ...accessChanges
    }
    await renderPane({...pageChanges, access: grantedAccess})
    expect(resolvedLine()!.textContent).toBe('Riley Chen can now view Q4 plan')
    expect(sharingSettingsLink() !== undefined).toBe(offersSharingSettings)
  }
)

test.each([
  ['Grant view', {...answeredAccess, users: [{role: 'viewer', user: {email: 'riley@acme.co'}}]}],
  ['Deny', answeredAccess]
])(
  'once an answer goes through, focus moves from the pressed button to the resolved line (%s)',
  async (label, access) => {
    await renderInRouter(<RequestPaneAnsweredLive />)
    const pressedButton = Array.from(container.querySelectorAll('button')).find(
      ({textContent}) => textContent === label
    )!
    act(() => pressedButton.focus())
    expect(document.activeElement?.textContent).toBe(label)
    await act(async () => answerShownRequest(access))
    expect(pressedButton.isConnected).toBe(false)
    expect(document.activeElement?.getAttribute('role')).toBe('status')
    expect(document.activeElement === resolvedLine()).toBe(true)
  }
)

test('a refused Grant view can be pressed again', async () => {
  await renderPane({})
  const grantViewButton = container.querySelector('button')!
  await act(async () => grantViewButton.click())
  expect(grantViewButton.getAttribute('aria-disabled')).toBe('true')
  const [[role, onRefused]] = mockAnswerPageAccessRequest.mock.calls
  expect(role).toBe('viewer')
  await act(async () => onRefused())
  expect(grantViewButton.getAttribute('aria-disabled')).toBe('false')
  await act(async () => grantViewButton.click())
  expect(mockAnswerPageAccessRequest).toHaveBeenCalledTimes(2)
})

test('a long link in the note wraps inside the pane', async () => {
  const longLinkReason = `See docs.acme.co/${'q4-budget-'.repeat(20)}draft`
  await renderPane({
    access: {...pendingAccess, pendingRequests: [{...rileyRequest, reason: longLinkReason}]}
  })
  const note = container.querySelector('section p')!
  expect(note.textContent).toBe(`“${longLinkReason}”`)
  expect(note.className.split(' ')).toContain('wrap-break-word')
})

test("shows the lock and no buttons when the Page can't be opened", async () => {
  await renderPane({access: {viewer: null, public: null, pendingRequests: [], users: []}})
  expect(answerButtons()).toBeNull()
  expect(container.querySelector('a, button')).toBeNull()
  expect(previewCard()).toBeNull()
  expect(excerpt()).toBeNull()
  expect(container.querySelector('section')!.textContent).toBe(
    'The pageQ4 plan · You no longer have access to this Page'
  )
})

test("a request it can't answer still offers an owner Sharing settings", async () => {
  const expiredCreatedAt = new Date(
    frozenNow - (PAGE_ACCESS_REQUEST_DAYS + 1) * ms('1d')
  ).toISOString()
  await renderPane({access: answeredAccess}, {createdAt: expiredCreatedAt})
  expect(resolvedLine()).toBeNull()
  expect(answerButtons()).toBeNull()
  expect(sharingSettingsLink()!.getAttribute('href')).toBe('/pages/q4-plan-9?share=')
  expect(previewCard()).not.toBeNull()
})

test.each([
  ['the viewer is no longer an owner', {access: {...pendingAccess, viewer: 'editor'}}],
  ['the Page is in the trash', {deletedAt: '2026-06-04T09:00:00'}]
])("a request it can't answer offers nothing to share (%s)", async (_caseName, pageChanges) => {
  await renderPane(pageChanges)
  expect(container.querySelector('a, button')).toBeNull()
  expect(answerButtons()).toBeNull()
  expect(resolvedLine()).toBeNull()
  expect(sectionLabels()).toEqual(['The page'])
})

test('Sharing settings for a synced block goes to the block itself', async () => {
  await renderPane({title: '', isSyncedBlock: true, access: answeredAccess})
  expect(sharingSettingsLink()!.getAttribute('href')).toBe('/pages/9?share=')
})
