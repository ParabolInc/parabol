import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import BaseTag from '../../../../components/Tag/BaseTag'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationObjectCard from '../NotificationObjectCard'
import paneObjectCardClassName from '../paneObjectCardClassName'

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

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const companyTile = <img alt='' src='company.png' className='size-10' />

const objectCard = () => container.firstElementChild!
const titleRow = () => objectCard().querySelector('.font-semibold')!
const metaLine = () => titleRow().nextElementSibling!

test('draws the tile it is given, the title and its line', () => {
  act(() =>
    root.render(
      <NotificationObjectCard
        tile={companyTile}
        title='acme.co'
        meta='Team leads there review join requests'
      />
    )
  )
  expect(objectCard().className.split(' ')).toEqual(
    expect.arrayContaining(['flex', 'items-center', 'gap-4', 'p-4'])
  )
  expect(objectCard().className).toContain(paneObjectCardClassName)
  const tileWrapper = objectCard().firstElementChild!
  expect(tileWrapper.tagName).toBe('DIV')
  expect(tileWrapper.getAttribute('aria-hidden')).toBe('true')
  expect(tileWrapper.firstElementChild!.getAttribute('src')).toBe('company.png')
  expect(titleRow().textContent).toBe('acme.co')
  expect(titleRow().children).toHaveLength(1)
  expect(metaLine().textContent).toBe('Team leads there review join requests')
  expect(metaLine().className).toContain('text-fg-secondary')
})

test('adds a tag after the name only when given', () => {
  act(() =>
    root.render(
      <NotificationObjectCard
        tile={companyTile}
        title='Growth'
        tag={<BaseTag className='bg-surface-well text-fg-primary'>Archived</BaseTag>}
        meta='12 past activities'
      />
    )
  )
  const [title, tag] = Array.from(titleRow().children)
  expect(title!.textContent).toBe('Growth')
  expect(tag!.textContent).toBe('Archived')
  expect(metaLine().textContent).toBe('12 past activities')
})
