import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Outlet, RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import type {NotificationContentAction} from '../../content/NotificationContent'
import NotificationPaneAction from '../NotificationPaneAction'

const mockExecute = jest.fn()

jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [(...args: unknown[]) => mockExecute(...args), false]
}))

const clickedVariables = {variables: {notificationId: 'notification1', status: 'CLICKED'}}

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockExecute.mockReset()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const renderAction = async (
  action: NotificationContentAction,
  loaders: Record<string, () => Promise<unknown>> = {}
) => {
  const router = createTestRouter({
    routes: {'/notifications': null, '/meet/meeting1': null},
    rootComponent: () => (
      <>
        <NotificationPaneAction notificationId='notification1' action={action} />
        <Outlet />
      </>
    ),
    initialEntry: '/notifications',
    loaders
  })
  router.update({defaultPreload: 'intent', defaultPreloadDelay: 0})
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return router
}

const click = async (element: HTMLElement) => {
  await act(async () => {
    element.click()
    await sleep(10)
  })
}

describe('a link action', () => {
  const linkAction = {label: 'Open discussion', href: '/meet/meeting1'}

  test('marks the notification clicked and opens its page', async () => {
    const router = await renderAction(linkAction)
    const link = container.querySelector('a')!
    expect(link.getAttribute('href')).toBe('/meet/meeting1')
    expect(link.textContent).toBe('Open discussion')
    expect(link.className).toContain('bg-surface-cta')

    await click(link)

    expect(mockExecute).toHaveBeenCalledTimes(1)
    expect(mockExecute).toHaveBeenCalledWith(clickedVariables)
    expect(router.state.location.pathname).toBe('/meet/meeting1')
  })

  test('never locks, so it opens its page and marks it clicked every time', async () => {
    const router = await renderAction(linkAction)
    await click(container.querySelector('a')!)
    await act(async () => router.navigate({to: '/notifications'}))
    const link = container.querySelector('a')!
    expect(link.hasAttribute('aria-disabled')).toBe(false)
    expect(link.className).not.toContain('aria-disabled:')

    await click(link)

    expect(mockExecute).toHaveBeenCalledTimes(2)
    expect(mockExecute).toHaveBeenLastCalledWith(clickedVariables)
    expect(router.state.location.pathname).toBe('/meet/meeting1')
  })
})

describe('a label that may run long', () => {
  const wrappingClassNames = ['whitespace-normal', 'h-auto', 'min-h-9', 'max-w-full', 'py-2']

  test('wraps its link label when the action asks', async () => {
    await renderAction({
      label: 'Open The Extremely Long Platform Reliability Guild Team’s tasks',
      wrapLabel: true,
      href: '/meet/meeting1'
    })
    const linkClassNames = container.querySelector('a')!.className.split(' ')
    expect(linkClassNames).toEqual(expect.arrayContaining(wrappingClassNames))
    expect(linkClassNames).not.toContain('whitespace-nowrap')
    expect(linkClassNames).not.toContain('h-9')
  })

  test('keeps every other action on one line, as before', async () => {
    await renderAction({label: 'Open discussion', href: '/meet/meeting1'})
    const linkClassNames = container.querySelector('a')!.className.split(' ')
    expect(linkClassNames).toEqual(expect.arrayContaining(['whitespace-nowrap', 'h-9']))
    expect(linkClassNames).not.toEqual(expect.arrayContaining(['whitespace-normal']))
  })
})

describe('a link action on a router that preloads on intent', () => {
  test('loads its page only when clicked, so a link to billing never pulls in Stripe on hover or focus', async () => {
    const loadMeeting = jest.fn(async () => null)
    await renderAction(
      {label: 'Update payment method', href: '/meet/meeting1'},
      {'/meet/meeting1': loadMeeting}
    )
    const link = container.querySelector('a')!

    await act(async () => {
      link.dispatchEvent(new MouseEvent('mouseover', {bubbles: true}))
      link.focus()
      link.dispatchEvent(new Event('touchstart', {bubbles: true}))
      await sleep(50)
    })
    expect(loadMeeting).not.toHaveBeenCalled()

    await click(link)
    expect(loadMeeting).toHaveBeenCalledTimes(1)
  })
})

describe('a button action', () => {
  test('marks it clicked, then acts', async () => {
    const calls: string[] = []
    mockExecute.mockImplementation(() => calls.push('mark clicked'))
    const onAct = jest.fn(() => calls.push('act'))
    await renderAction({label: 'Accept invitation', onAct})
    const button = container.querySelector('button')!
    expect(button.className).toContain('bg-surface-cta')
    expect(container.querySelector('a')).toBeNull()

    await click(button)

    expect(mockExecute).toHaveBeenCalledWith(clickedVariables)
    expect(onAct).toHaveBeenCalledTimes(1)
    expect(calls).toEqual(['mark clicked', 'act'])
  })

  test('acts once however often it is clicked', async () => {
    const onAct = jest.fn()
    await renderAction({label: 'Accept invitation', onAct})
    const button = container.querySelector('button')!

    await click(button)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.className).toContain('aria-disabled:opacity-50')
    expect(button.className).toContain('aria-disabled:focus-visible:opacity-100')
    await click(button)
    await click(button)

    expect(mockExecute).toHaveBeenCalledTimes(1)
    expect(onAct).toHaveBeenCalledTimes(1)
  })

  test('keeps keyboard focus once it locks', async () => {
    await renderAction({label: 'Accept invitation', onAct: jest.fn()})
    const button = container.querySelector('button')!
    act(() => button.focus())

    await click(button)

    expect(button.disabled).toBe(false)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(button)
  })

  test('takes a second click itself, acting nothing and keeping focus', async () => {
    const onAct = jest.fn()
    await renderAction({label: 'Request to join', onAct})
    const button = container.querySelector('button')!
    act(() => button.focus())

    await click(button)
    await click(button)

    expect(button.className).not.toContain('aria-disabled:pointer-events-none')
    expect(onAct).toHaveBeenCalledTimes(1)
    expect(mockExecute).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(button)
  })

  test('unlocks once its action is refused, so it can be tried again', async () => {
    const refusalCallbacks: Array<() => void> = []
    const onAct = jest.fn((onRefused: () => void) => {
      refusalCallbacks.push(onRefused)
    })
    await renderAction({label: 'Grant view', onAct})
    const button = container.querySelector('button')!
    act(() => button.focus())

    await click(button)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    await act(async () => refusalCallbacks[0]!())

    expect(button.getAttribute('aria-disabled')).toBe('false')
    expect(document.activeElement).toBe(button)
    await click(button)
    expect(onAct).toHaveBeenCalledTimes(2)
  })

  test('takes the focus outline', async () => {
    await renderAction({label: 'Accept invitation', onAct: jest.fn()})
    expect(container.querySelector('button')!.className).toContain(
      'focus-visible:outline-accent-strong'
    )
  })
})
