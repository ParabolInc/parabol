import {Window} from 'happy-dom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import sleep from '../../../../utils/sleep'
import SupportOrgAvatar from '../SupportOrgAvatar'

jest.mock('../../../../ui/Avatar/AvatarImage', () => ({
  AvatarImage: ({src, alt}: {src?: string; alt?: string}) =>
    jest.requireActual('react').createElement('img', {src, alt})
}))

const happyWindow = new Window({url: 'https://parabol.test/'})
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
  container.remove()
})

const renderAvatar = async (props: Parameters<typeof SupportOrgAvatar>[0]) => {
  await act(async () => root.render(<SupportOrgAvatar {...props} />))
  return container.firstElementChild!
}

test.each([[null], [undefined], ['']])(
  'an organization with picture %j shows the default glyph, hidden from readers, with no initial',
  async (picture) => {
    const avatar = await renderAvatar({picture})
    const glyph = avatar.querySelector('img')!
    expect(glyph.getAttribute('src')).toBe('avatar-organization.svg')
    expect(glyph.getAttribute('alt')).toBe('')
    expect(avatar.getAttribute('aria-hidden')).toBe('true')
    expect(avatar.textContent).toBe('')
  }
)

test('an organization with a picture shows it', async () => {
  const avatar = await renderAvatar({picture: 'https://parabol.test/acme.png'})
  expect(avatar.querySelector('img')!.getAttribute('src')).toBe('https://parabol.test/acme.png')
})

test('a picture that never loads falls back to the default glyph, like the app avatars', async () => {
  const avatar = await renderAvatar({picture: 'https://parabol.test/acme.png'})
  await act(async () => {
    await sleep(250)
  })
  const [, fallbackGlyph] = [...avatar.querySelectorAll('img')]
  expect(fallbackGlyph!.getAttribute('src')).toBe('avatar-organization.svg')
  expect(fallbackGlyph!.getAttribute('alt')).toBe('')
})

test('it is 32px by default and takes another size from its caller', async () => {
  expect((await renderAvatar({picture: null})).className).toContain('size-8')
  await act(async () => root.unmount())
  root = createRoot(container)
  const largerAvatar = await renderAvatar({picture: null, className: 'size-10'})
  expect(largerAvatar.className).toContain('size-10')
  expect(largerAvatar.className).not.toContain('size-8')
})
