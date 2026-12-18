import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {type AnyRouter, RouterProvider} from '@tanstack/react-router'
import {act, createElement, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {NotificationContentRender} from '../../content/NotificationContent'

interface ContentPickerProps {
  notification: never
  children: NotificationContentRender
}

export const contentPickerRendering = (contentPath: string) => ({
  __esModule: true,
  default: ({notification, children}: ContentPickerProps) =>
    createElement(jest.requireActual(contentPath).default, {notification, children})
})

export const renderRouter = async (root: Root, router: AnyRouter) => {
  await router.load()
  await act(async () => root.render(<RouterProvider router={router} />))
}

const NAVIGATION_LIMIT_MS = 2000

export const clickThroughRouter = async (router: AnyRouter, link: HTMLElement) => {
  let unsubscribe = () => {}
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const navigation = new Promise<void>((resolve, reject) => {
    unsubscribe = router.subscribe('onResolved', () => resolve())
    timeoutId = setTimeout(
      () => reject(new Error(`The click did not navigate within ${NAVIGATION_LIMIT_MS} ms`)),
      NAVIGATION_LIMIT_MS
    )
  })
  try {
    await act(async () => {
      link.click()
      await navigation
    })
  } finally {
    unsubscribe()
    clearTimeout(timeoutId)
  }
}

export const fakeOnlyDate = (frozenNow: number | Date) =>
  jest.useFakeTimers({
    now: frozenNow,
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout'
    ]
  })

const setUpPaneInRouter = (frozenNow: number) => {
  const container = document.createElement('div')
  let root: Root
  beforeAll(() => {
    Object.assign(globalThis, {self: happyWindow})
    fakeOnlyDate(frozenNow)
  })
  afterAll(async () => {
    jest.useRealTimers()
    jest.restoreAllMocks()
    await happyWindow.happyDOM.close()
  })
  beforeEach(() => {
    document.body.appendChild(container)
    root = createRoot(container)
  })
  afterEach(async () => {
    await act(async () => root.unmount())
    destroyTestRouters()
    container.remove()
  })
  const renderPaneInRouter = async (element: ReactNode, initialEntry = '/inbox') => {
    const router = createTestRouter({routes: {'/inbox': element}, initialEntry})
    await renderRouter(root, router)
    return router
  }
  const resolvedLine = () => container.querySelector('[role="status"]')
  const sectionLabels = () =>
    Array.from(container.querySelectorAll('section h3'), (h3) => h3.textContent)
  const headerMeta = () => container.querySelector('h2 + p')!.textContent
  const paneNote = () => container.querySelector('section ~ p')!
  const sectionNote = () => container.querySelector('section p')
  const noteLine = () => container.querySelector('p > svg + span')
  const objectCardText = () =>
    container.querySelector('section [aria-hidden="true"]')!.nextElementSibling!
  const objectCardTitle = () => objectCardText().firstElementChild!.textContent
  const objectCardLine = () => objectCardText().lastElementChild!.textContent
  return {
    container,
    renderPaneInRouter,
    resolvedLine,
    sectionLabels,
    headerMeta,
    paneNote,
    sectionNote,
    noteLine,
    objectCardTitle,
    objectCardLine
  }
}

export default setUpPaneInRouter
