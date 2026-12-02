import {RouterProvider} from '@tanstack/react-router'
import {Window} from 'happy-dom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {SupportInboxRow_thread$key} from '../../../../__generated__/SupportInboxRow_thread.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import SupportInboxRow from '../SupportInboxRow'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
// Radix draws its image only once the browser has loaded it, which happy-dom never does
jest.mock('../../../../ui/Avatar/AvatarImage', () => ({
  AvatarImage: ({src, alt}: {src?: string; alt?: string}) =>
    jest.requireActual('react').createElement('img', {src, alt})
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

const renderRow = async (organizationPicture: string | null, isSelected: boolean) => {
  const thread = {
    id: 'supportThread:abc',
    subject: 'Billing question',
    status: 'open',
    isStaffStarted: false,
    lastMessageAt: new Date().toISOString(),
    organization: {
      id: 'org1',
      name: 'Acme',
      picture: organizationPicture,
      tier: 'team',
      billingTier: 'team'
    },
    startedBy: {name: 'Maya'},
    lastMessage: {author: {isStaff: false}}
  } as unknown as SupportInboxRow_thread$key
  const router = createTestRouter({
    routes: {
      '/admin/support/$threadId': <SupportInboxRow thread={thread} isSelected={isSelected} />
    },
    initialEntry: '/admin/support/supportThread:abc'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await wait(10)
  })
  return container.querySelector('a')!
}

test('the open thread is picked with the same fill and bar as other picked rows', async () => {
  const row = await renderRow(null, true)
  expect(row.getAttribute('aria-current')).toBe('page')
  expect(row.className).toContain('bg-surface-row-picked')
  expect(row.className).toContain('shadow-[inset_3px_0_0_var(--color-accent-active)]')
  expect(row.className).not.toContain('border-l-2')
  expect(row.className).not.toContain('hover:bg-surface-hover')
})

test('another thread is not picked', async () => {
  const row = await renderRow(null, false)
  expect(row.getAttribute('aria-current')).toBeNull()
  expect(row.className).not.toContain('bg-surface-row-picked')
  expect(row.className).not.toContain('shadow-[inset_3px_0_0_var(--color-accent-active)]')
  expect(row.className).toContain('hover:bg-surface-hover')
})

test('an organization without a picture shows the same glyph as the rest of the app, not an initial', async () => {
  const row = await renderRow(null, false)
  const avatar = row.querySelector('img')!
  expect(avatar.getAttribute('src')).toBe('avatar-organization.svg')
  expect(avatar.getAttribute('alt')).toBe('')
  expect(row.querySelector('[aria-hidden="true"]')!.textContent).toBe('')
})

test('an organization with a picture shows it', async () => {
  const row = await renderRow('https://parabol.test/acme.png', false)
  expect(row.querySelector('img')!.getAttribute('src')).toBe('https://parabol.test/acme.png')
})

test('a picture that never loads falls back to the same glyph, like the app avatars', async () => {
  const row = await renderRow('https://parabol.test/acme.png', false)
  await act(async () => {
    await wait(250)
  })
  const [picture, fallbackGlyph] = [...row.querySelectorAll('img')]
  expect(picture!.getAttribute('src')).toBe('https://parabol.test/acme.png')
  expect(fallbackGlyph!.getAttribute('src')).toBe('avatar-organization.svg')
  expect(fallbackGlyph!.getAttribute('alt')).toBe('')
})
