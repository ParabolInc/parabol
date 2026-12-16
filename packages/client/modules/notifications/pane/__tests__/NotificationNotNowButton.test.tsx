import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Outlet, RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import getNotificationRowElementId from '../../getNotificationRowElementId'
import NotificationNotNowButton from '../NotificationNotNowButton'

const mockSetNotificationStatus = jest.fn()
const mockBreakpoint = {isWide: true}

jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [(...args: unknown[]) => mockSetNotificationStatus(...args), false]
}))
jest.mock('../../../../hooks/useBreakpoint', () => ({
  __esModule: true,
  default: () => mockBreakpoint.isWide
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
  mockSetNotificationStatus.mockReset()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const renderNotNow = async (isWide: boolean, pagePath = '/notifications') => {
  mockBreakpoint.isWide = isWide
  const router = createTestRouter({
    routes: {'/notifications': null, '/notifications/history': null},
    rootComponent: () => (
      <>
        <a
          id={getNotificationRowElementId('notification1')}
          href='/notifications?notification=notification1'
        >
          Accept invitation
        </a>
        <NotificationNotNowButton notificationId='notification1' />
        <Outlet />
      </>
    ),
    initialEntry: `${pagePath}?q=acme&notification=notification1`
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return router
}

const notNowButton = () =>
  Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Not now'
  )!

const pressNotNow = async () => {
  const button = notNowButton()
  act(() => button.focus())
  await act(async () => {
    button.click()
    await sleep(10)
  })
}

test('marks it clicked, puts focus on its row and closes the pane', async () => {
  const router = await renderNotNow(true)
  const row = document.getElementById(getNotificationRowElementId('notification1'))!
  expect(notNowButton().className.split(' ')).toEqual(
    expect.arrayContaining(['text-fg-primary', 'focus-visible:outline-accent-strong'])
  )

  await pressNotNow()

  expect(document.activeElement).toBe(row)
  expect(router.state.location.search).toEqual({q: 'acme'})
  expect(mockSetNotificationStatus).toHaveBeenCalledWith({
    variables: {notificationId: 'notification1', status: 'CLICKED'}
  })
})

test('replaces the entry on a wide screen and pushes on a phone', async () => {
  const wideRouter = await renderNotNow(true)
  await pressNotNow()
  expect(wideRouter.history.length).toBe(1)
  expect(wideRouter.state.location.href).toBe('/notifications?q=acme')
  await act(async () => root.unmount())
  root = createRoot(container)

  const phoneRouter = await renderNotNow(false)
  expect(phoneRouter.history.length).toBe(1)
  await pressNotNow()
  expect(phoneRouter.history.length).toBe(2)
  expect(phoneRouter.state.location.href).toBe('/notifications?q=acme')
})

test('tells nobody', async () => {
  await renderNotNow(true)

  await pressNotNow()

  expect(mockSetNotificationStatus).toHaveBeenCalledTimes(1)
  expect(mockSetNotificationStatus.mock.calls[0]).toEqual([
    {variables: {notificationId: 'notification1', status: 'CLICKED'}}
  ])
})

test('on History it closes the pane and stays on History', async () => {
  const router = await renderNotNow(true, '/notifications/history')

  await pressNotNow()

  expect(router.state.location.href).toBe('/notifications/history?q=acme')
  expect(router.history.length).toBe(1)
})
