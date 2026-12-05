import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {useIsActivitiesEnabled_viewer$key} from '../../../__generated__/useIsActivitiesEnabled_viewer.graphql'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import GoToMeetingsButton from '../GoToMeetingsButton'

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

const renderButton = async (className?: string) => {
  const router = createTestRouter({
    routes: {
      '/notifications': <GoToMeetingsButton viewerRef={viewerRef} className={className} />,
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

test.each([
  {isActivitiesEnabled: true, label: 'Go to Activities'},
  {isActivitiesEnabled: false, label: 'Go to Meetings'}
])(
  'says Activities or Meetings as the nav does, and opens /meetings: $label',
  async ({isActivitiesEnabled, label}) => {
    mockIsActivitiesEnabled = isActivitiesEnabled
    const {router} = await renderButton()
    const meetingsLink = container.querySelector('a')!
    expect(meetingsLink.textContent).toBe(label)
    expect(meetingsLink.getAttribute('href')).toBe('/meetings')
    expect(meetingsLink.className).toContain('border-hairline-strong')
    expect(meetingsLink.className).toContain('focus-visible:outline-accent-strong')
    await act(async () => {
      meetingsLink.click()
      await sleep(10)
    })
    expect(router.state.location.pathname).toBe('/meetings')
  }
)

test('puts the caller’s classes before the focus outline', async () => {
  await renderButton('mt-4')
  expect(container.querySelector('a')!.className).toContain(
    'mt-4 focus-visible:outline-2 focus-visible:outline-accent-strong'
  )
})
