import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import type {NotificationAvatarSource} from '../content/NotificationContent'
import NotificationAvatar from '../NotificationAvatar'

jest.mock('../../../ui/Avatar/AvatarImage', () => ({
  AvatarImage: ({src, alt}: {src?: string; alt?: string}) =>
    jest.requireActual('react').createElement('img', {src, alt})
}))

let root: Root
let container: HTMLElement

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

const renderAvatar = async (source: NotificationAvatarSource, className?: string) => {
  await act(async () => root.render(<NotificationAvatar source={source} className={className} />))
  return container.firstElementChild!
}

test.each([
  ['a person with a picture', {kind: 'person', name: 'Sam Kim', picture: 'sam.png'}, 'sam.png'],
  [
    'a person without a picture',
    {kind: 'person', name: 'Sam Kim', picture: null},
    'avatar-user.svg'
  ],
  ['an anonymous author', {kind: 'anonymous'}, 'anonymous-avatar.svg'],
  ['Parabol', {kind: 'parabol'}, 'mark-color.svg'],
  [
    'an organization without a picture',
    {kind: 'organization', picture: null},
    'avatar-organization.svg'
  ]
] satisfies [string, NotificationAvatarSource, string][])(
  'draws %s as a decorative image',
  async (_caseName, source, expectedSrc) => {
    const avatar = await renderAvatar(source)
    const image = avatar.querySelector('img')!
    expect(image.getAttribute('src')).toBe(expectedSrc)
    expect(image.getAttribute('alt')).toBe('')
    expect(avatar.getAttribute('aria-hidden')).toBe('true')
  }
)

test('an organization with a picture shows it', async () => {
  const avatar = await renderAvatar({
    kind: 'organization',
    picture: 'https://parabol.test/acme.png'
  })
  expect(avatar.querySelector('img')!.getAttribute('src')).toBe('https://parabol.test/acme.png')
})

test('a person whose picture never loads falls back to the default user image', async () => {
  const avatar = await renderAvatar({kind: 'person', name: 'Sam Kim', picture: 'sam.png'})
  await act(async () => {
    await sleep(250)
  })
  const [, fallbackImage] = [...avatar.querySelectorAll('img')]
  expect(fallbackImage!.getAttribute('src')).toBe('avatar-user.svg')
  expect(fallbackImage!.getAttribute('alt')).toBe('')
})

test.each([
  ['a person', {kind: 'person', name: 'Sam Kim', picture: null}],
  ['an anonymous author', {kind: 'anonymous'}],
  ['Parabol', {kind: 'parabol'}],
  ['an organization', {kind: 'organization', picture: null}]
] satisfies [string, NotificationAvatarSource][])(
  'passes the class name of %s to its root',
  async (_caseName, source) => {
    const avatar = await renderAvatar(source, 'size-10')
    expect(avatar.className).toContain('size-10')
    expect(avatar.className).not.toContain('size-8')
  }
)
