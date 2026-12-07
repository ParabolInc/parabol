import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {OrgContextPanel_thread$key} from '../../../../__generated__/OrgContextPanel_thread.graphql'
import sleep from '../../../../utils/sleep'
import OrgContextPanel from '../OrgContextPanel'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../mutations/useAddSupportThreadMemberMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../AddSupportPersonMenuRoot', () => ({__esModule: true, default: () => null}))
jest.mock('../../../../ui/Avatar/AvatarImage', () => ({
  AvatarImage: ({src, alt}: {src?: string; alt?: string}) =>
    jest.requireActual('react').createElement('img', {src, alt})
}))

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const renderPanel = (organizationPicture: string | null, billingTier = 'team') => {
  const thread = {
    id: 'supportThread:abc',
    organization: {
      id: 'org1',
      name: 'Acme',
      picture: organizationPicture,
      tier: 'team',
      billingTier
    },
    members: []
  } as unknown as OrgContextPanel_thread$key
  act(() => {
    root.render(<OrgContextPanel thread={thread} />)
  })
  return container.querySelector<HTMLElement>('[aria-hidden="true"]')!
}

test('an organization without a picture shows the same glyph as the inbox row, not an initial', () => {
  const avatar = renderPanel(null)
  const glyph = avatar.querySelector('img')!
  expect(glyph.getAttribute('src')).toBe('avatar-organization.svg')
  expect(glyph.getAttribute('alt')).toBe('')
  expect(avatar.textContent).toBe('')
})

test('a picture that never loads falls back to the same glyph', async () => {
  const avatar = renderPanel('https://parabol.test/acme.png')
  await act(async () => {
    await sleep(250)
  })
  const [picture, fallbackGlyph] = Array.from(avatar.querySelectorAll('img'))
  expect(picture!.getAttribute('src')).toBe('https://parabol.test/acme.png')
  expect(fallbackGlyph!.getAttribute('src')).toBe('avatar-organization.svg')
  expect(avatar.textContent).toBe('')
})

test('the add-someone trigger keeps its accent text off a hover fill and outlines keyboard focus', () => {
  renderPanel(null)
  const trigger = Array.from(container.querySelectorAll('button')).find(
    ({textContent}) => textContent === 'Add someone from Acme'
  )!
  expect(trigger.className).toContain('text-accent-strong')
  expect(trigger.className).not.toContain('bg-surface-hover')
  expect(trigger.className).toContain('hover:underline')
  expect(trigger.className).toContain('focus-visible:outline-accent-strong')
})

test.each([
  ['team', 'Team'],
  ['starter', 'Free Trial']
])('an organization on Team paying for %s shows the %s tag', (billingTier, label) => {
  renderPanel(null, billingTier)
  expect(container.textContent).toContain(`Acme${label}`)
})
