import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import NotificationsCaughtUp from '../NotificationsCaughtUp'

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
    routes: {'/notifications': <NotificationsCaughtUp />, '/meetings': <div />},
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return {router}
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
  expect(illustration.className).toContain('dark:brightness-[.94]')
})

test('offers an outline link to Activities as the only interactive element', async () => {
  await renderCaughtUp()
  const links = container.querySelectorAll('a')
  expect(links).toHaveLength(1)
  expect(container.querySelectorAll('button')).toHaveLength(0)
  const activitiesLink = links[0]!
  expect(activitiesLink.textContent).toBe('Go to Activities')
  expect(activitiesLink.getAttribute('href')).toBe('/meetings')
  expect(activitiesLink.className).toContain('border-hairline-strong')
  expect(activitiesLink.className).toContain('focus-visible:outline-accent-strong')
})

test('the link goes to Activities', async () => {
  const {router} = await renderCaughtUp()
  await act(async () => {
    container.querySelector('a')!.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/meetings')
})
