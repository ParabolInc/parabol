import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PromoteToBillingLeaderPane_notification$key} from '../../../../__generated__/PromoteToBillingLeaderPane_notification.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {HOUR} from '../../../../utils/date/relativeDate'
import sleep from '../../../../utils/sleep'
import type {NotificationContent} from '../../content/NotificationContent'
import PromoteToBillingLeaderPane from '../PromoteToBillingLeaderPane'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../content/NotificationContentPicker', () => ({
  __esModule: true,
  default: ({children}: {children: (content: NotificationContent) => unknown}) =>
    children(mockPromotionContent)
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../../../../ui/Avatar/AvatarImage', () => ({
  AvatarImage: ({src, alt}: {src?: string; alt?: string}) =>
    jest.requireActual('react').createElement('img', {src, alt})
}))
jest.mock('../BillingLeaderOrganizationRoot', () => ({
  __esModule: true,
  default: ({orgId}: {orgId: string}) =>
    jest.requireActual('react').createElement('div', {'data-org-id': orgId}, 'Organization details')
}))

const mockPromotionContent: NotificationContent = {
  avatar: {kind: 'organization', picture: null},
  message: 'You’ve been promoted to billing leader for Acme',
  place: 'Acme',
  action: {label: 'See organization', href: '/me/organizations/org1'}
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
  } as unknown as PromoteToBillingLeaderPane_notification$key
  const router = createTestRouter({
    routes: {'/notifications': <PromoteToBillingLeaderPane notification={notification} />},
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

test("shows the time alone and loads the organization's details", async () => {
  await renderPane()
  expect(container.querySelector('h2')!.textContent).toBe(
    'You’ve been promoted to billing leader for Acme'
  )
  expect(container.querySelector('h2 + p')!.textContent).toBe('2 hours ago')
  const seeOrganizationLink = container.querySelector('a')!
  expect(seeOrganizationLink.textContent).toBe('See organization')
  expect(seeOrganizationLink.getAttribute('href')).toBe('/me/organizations/org1')
  const organizationDetails = container.querySelector('[data-org-id]')!
  expect(organizationDetails.getAttribute('data-org-id')).toBe('org1')
  expect(organizationDetails.previousElementSibling).toBe(seeOrganizationLink.parentElement)
})
