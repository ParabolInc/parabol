import {RouterProvider} from '@tanstack/react-router'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'

let mountedRoot: Root | null = null
let mountedContainer: HTMLElement | null = null

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterEach(async () => {
  await act(async () => mountedRoot?.unmount())
  destroyTestRouters()
  mountedContainer?.remove()
  mountedRoot = null
  mountedContainer = null
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

const renderAtRoute = async (
  initialEntry: string,
  element: ReactNode,
  idleReviewElement: ReactNode = element
) => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  mountedRoot = root
  mountedContainer = container
  const router = createTestRouter({
    routes: {'/meetings': element, '/meetings/idle': idleReviewElement},
    initialEntry
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return {router, container}
}

export const linkHref = (text: string) =>
  [...(mountedContainer?.querySelectorAll('a') ?? [])]
    .find((link) => link.textContent?.includes(text))
    ?.getAttribute('href')

export default renderAtRoute
