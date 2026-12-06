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
    jest.spyOn(Date, 'now').mockReturnValue(frozenNow)
  })
  afterAll(async () => {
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
  const renderPaneInRouter = async (element: ReactNode) => {
    const router = createTestRouter({
      routes: {'/notifications': element},
      initialEntry: '/notifications'
    })
    await act(async () => {
      root.render(<RouterProvider router={router} />)
      await sleep(10)
    })
  }
  return {container, renderPaneInRouter}
}

export default setUpPaneInRouter
