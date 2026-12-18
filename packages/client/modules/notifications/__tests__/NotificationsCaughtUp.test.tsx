import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {useIsActivitiesEnabled_viewer$key} from '../../../__generated__/useIsActivitiesEnabled_viewer.graphql'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import NotificationsCaughtUp from '../NotificationsCaughtUp'

jest.mock('../../../hooks/useIsActivitiesEnabled', () => ({
  __esModule: true,
  default: () => true
}))

const viewerRef = {} as unknown as useIsActivitiesEnabled_viewer$key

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

const renderCaughtUp = async () => {
  const router = createTestRouter({
    routes: {
      '/inbox': <NotificationsCaughtUp viewerRef={viewerRef} />,
      '/meetings': <div />
    },
    initialEntry: '/inbox'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

test('says the viewer is all caught up under an h2', async () => {
  await renderCaughtUp()
  const headings = container.querySelectorAll('h2')
  expect(headings).toHaveLength(1)
  expect(headings[0]!.textContent).toBe('You’re all caught up')
})

test('says what to do next', async () => {
  await renderCaughtUp()
  expect(container.querySelector('p')!.textContent).toBe(
    'Nothing new since you last looked. Pick anything on the left to see it again.'
  )
})

test('draws a decorative illustration', async () => {
  await renderCaughtUp()
  const illustration = container.querySelector('img')!
  expect(illustration.getAttribute('alt')).toBe('')
})
