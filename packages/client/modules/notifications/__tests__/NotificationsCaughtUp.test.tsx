import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {useIsActivitiesEnabled_viewer$key} from '../../../__generated__/useIsActivitiesEnabled_viewer.graphql'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import NotificationsCaughtUp from '../NotificationsCaughtUp'

let mockIsActivitiesEnabled = true

jest.mock('../../../hooks/useIsActivitiesEnabled', () => ({
  __esModule: true,
  default: () => mockIsActivitiesEnabled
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
  mockIsActivitiesEnabled = true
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
      '/notifications': <NotificationsCaughtUp viewerRef={viewerRef} />,
      '/meetings': <div />
    },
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

test.each([
  {isActivitiesEnabled: true, label: 'Go to Activities'},
  {isActivitiesEnabled: false, label: 'Go to Meetings'}
])(
  'offers an outline link named as the nav names /meetings when isActivitiesEnabled=$isActivitiesEnabled',
  async ({isActivitiesEnabled, label}) => {
    mockIsActivitiesEnabled = isActivitiesEnabled
    await renderCaughtUp()
    const links = container.querySelectorAll('a')
    expect(links).toHaveLength(1)
    expect(container.querySelectorAll('button')).toHaveLength(0)
    const meetingsLink = links[0]!
    expect(meetingsLink.textContent).toBe(label)
    expect(meetingsLink.getAttribute('href')).toBe('/meetings')
    expect(meetingsLink.className).toContain('border-hairline-strong')
    expect(meetingsLink.className).toContain('focus-visible:outline-accent-strong')
  }
)

test('centres the illustration, words and link in the pane', async () => {
  await renderCaughtUp()
  const caughtUp = container.querySelector('h2')!.parentElement!
  expect(caughtUp.className).toBe('m-auto flex min-h-0 flex-col px-6 py-3 items-center text-center')
})

test('renders the caught-up pane markup unchanged', async () => {
  await renderCaughtUp()
  expect(container.innerHTML).toBe(
    '<div class="m-auto flex min-h-0 flex-col px-6 py-3 items-center text-center">' +
      '<div class="mx-auto my-[14px] w-40 text-center min-[380px]:w-[260px]">' +
      '<img class="h-auto w-4/5 dark:brightness-[.94]" alt="" src="discussions.png"></div>' +
      '<h2 class="m-0 font-semibold text-fg-primary text-lg leading-6">You’re all caught up</h2>' +
      '<p class="m-0 mt-1 max-w-80 text-fg-secondary text-sm leading-5">' +
      'Nothing new since you last looked. Pick anything on the left to see it again.</p>' +
      '<a class="inline-flex shrink-0 cursor-pointer select-none items-center justify-center whitespace-nowrap rounded-md transition-colors focus-visible:ring-1 disabled:pointer-events-none disabled:opacity-50 text-fg-primary border border-hairline-strong hover:bg-surface-hover py-1 bg-transparent font-semibold h-9 px-4 text-sm mt-4 focus-visible:outline-2 focus-visible:outline-accent-strong focus-visible:outline-solid focus-visible:outline-offset-2" href="/meetings">Go to Activities</a>' +
      '</div>'
  )
})

test('the link goes to Activities', async () => {
  const {router} = await renderCaughtUp()
  await act(async () => {
    container.querySelector('a')!.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/meetings')
})
