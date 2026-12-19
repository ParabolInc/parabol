import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act, createElement, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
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

const setUpPaneInRouter = (frozenNow: number) => {
  const container = document.createElement('div')
  let root: Root
  beforeAll(() => {
    Object.assign(globalThis, {self: happyWindow})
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
    await act(async () => {
      root.render(<RouterProvider router={router} />)
      await sleep(10)
    })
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
