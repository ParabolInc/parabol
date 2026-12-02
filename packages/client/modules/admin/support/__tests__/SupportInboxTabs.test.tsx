import {RouterProvider} from '@tanstack/react-router'
import {Window} from 'happy-dom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {SupportInboxTabs_inbox$key} from '../../../../__generated__/SupportInboxTabs_inbox.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import SupportInboxTabs from '../SupportInboxTabs'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))

const happyWindow = new Window({url: 'https://parabol.test/'})
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {
    window: happyWindow,
    document: happyWindow.document,
    self: happyWindow,
    IS_REACT_ACT_ENVIRONMENT: true
  })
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

test('the selected tab is underlined like the other selected tabs in the app', async () => {
  const inbox = {openCount: 3, waitingOnUsCount: 1} as unknown as SupportInboxTabs_inbox$key
  const router = createTestRouter({
    routes: {'/admin/support': <SupportInboxTabs inbox={inbox} filter='waitingOnUs' />},
    initialEntry: '/admin/support?filter=waitingOnUs'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await wait(10)
  })
  const [openTab, waitingTab, resolvedTab] = [...container.querySelectorAll('a')]
  expect(waitingTab!.textContent).toBe('Waiting on us · 1')
  expect(waitingTab!.getAttribute('aria-current')).toBe('page')
  expect(waitingTab!.className).toContain('border-accent-active')
  expect(waitingTab!.className).not.toMatch(/border-accent(?!-)/)
  for (const otherTab of [openTab!, resolvedTab!]) {
    expect(otherTab.getAttribute('aria-current')).toBeNull()
    expect(otherTab.className).toContain('border-transparent')
    expect(otherTab.className).not.toContain('border-accent')
  }
})
