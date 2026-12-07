import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PaymentRejectedPane_notification$key} from '../../../../__generated__/PaymentRejectedPane_notification.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {HOUR} from '../../../../utils/date/relativeDate'
import sleep from '../../../../utils/sleep'
import type {NotificationContent} from '../../content/NotificationContent'
import PaymentRejectedPane from '../PaymentRejectedPane'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../content/NotificationContentPicker', () => ({
  __esModule: true,
  default: ({children}: {children: (content: NotificationContent) => unknown}) =>
    children(mockRejectedPaymentContent)
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../CardOnFileRoot', () => ({
  __esModule: true,
  default: ({orgId}: {orgId: string}) =>
    jest.requireActual('react').createElement('div', {'data-org-id': orgId}, 'Card slot')
}))

const mockRejectedPaymentContent: NotificationContent = {
  avatar: {kind: 'parabol'},
  message: 'Your Visa card ending in 0042 was rejected',
  place: 'Acme',
  action: {label: 'Update payment method', href: '/me/organizations/org1'}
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

const renderPane = async () => {
  const notification = {
    id: 'notification1',
    createdAt: new Date(Date.now() - 2 * HOUR).toISOString(),
    organization: {id: 'org1'}
  } as unknown as PaymentRejectedPane_notification$key
  const router = createTestRouter({
    routes: {'/notifications': <PaymentRejectedPane notification={notification} />},
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

test('keeps the organization under the sentence and offers Update payment method', async () => {
  await renderPane()
  expect(container.querySelector('h2')!.textContent).toBe(
    'Your Visa card ending in 0042 was rejected'
  )
  expect(container.querySelector('h2 + p')!.textContent).toBe('Acme · 2 hours ago')
  const updatePaymentLink = container.querySelector('a')!
  expect(updatePaymentLink.textContent).toBe('Update payment method')
  expect(updatePaymentLink.getAttribute('href')).toBe('/me/organizations/org1')
  expect(updatePaymentLink.parentElement!.children).toHaveLength(1)
  const cardOnFile = container.querySelector('[data-org-id]')!
  expect(cardOnFile.getAttribute('data-org-id')).toBe('org1')
  expect(cardOnFile.previousElementSibling).toBe(updatePaymentLink.parentElement)
  expect(cardOnFile.textContent).toBe('Card slot')
  expect(container.textContent).not.toMatch(/Message Parabol|What happens next|Card on file/i)
})
