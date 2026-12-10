import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import PageNoAccessNotice from '../PageNoAccessNotice'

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

const renderNotice = (title: string | null, isSyncedBlock = false) => {
  act(() => root.render(<PageNoAccessNotice title={title} isSyncedBlock={isSyncedBlock} />))
}

test('names the Page and says access is gone, with a hidden lock', () => {
  renderNotice('Roadmap')
  expect(container.textContent).toBe('Roadmap · You no longer have access to this Page')
  const pageTitle = container.querySelector('b')!
  expect(pageTitle.textContent).toBe('Roadmap')
  expect(pageTitle.className).toBe('font-semibold text-fg-primary')
  expect(container.querySelector("svg[aria-hidden='true']")).not.toBeNull()
})

test.each(['', null])('an untitled Page reads <Untitled> (title %p)', (title) => {
  renderNotice(title)
  expect(container.querySelector('b')!.textContent).toBe('<Untitled>')
  expect(container.textContent).toBe('<Untitled> · You no longer have access to this Page')
})

test.each(['', null])('a synced block the viewer lost reads Synced block (title %p)', (title) => {
  renderNotice(title, true)
  expect(container.querySelector('b')!.textContent).toBe('Synced block')
  expect(container.textContent).toBe('Synced block · You no longer have access to this Page')
})

test('a given message replaces the line after the title', () => {
  act(() =>
    root.render(
      <PageNoAccessNotice
        title='Roadmap'
        isSyncedBlock={false}
        message='Request access to read what Ana Lopez wrote.'
      />
    )
  )
  expect(container.textContent).toBe('Roadmap · Request access to read what Ana Lopez wrote.')
  expect(container.textContent).not.toContain('You no longer have access to this Page')
  expect(container.querySelector('b')!.textContent).toBe('Roadmap')
})

test.each([
  {caseName: 'the default line', message: undefined},
  {caseName: 'a given message', message: 'Request access to read what Ana Lopez wrote.'}
])('keeps the text after the title in one text node with $caseName', ({message}) => {
  act(() =>
    root.render(<PageNoAccessNotice title='Roadmap' isSyncedBlock={false} message={message} />)
  )
  const textNodesBesideTitle = Array.from(container.querySelector('b')!.parentElement!.childNodes)
    .filter((child) => child.nodeType === child.TEXT_NODE)
    .map(({textContent}) => textContent)
  expect(textNodesBesideTitle).toHaveLength(1)
  expect(textNodesBesideTitle[0]).toMatch(/^ · \S/)
})

test('offers no way to ask for access', () => {
  renderNotice('Roadmap')
  expect(container.querySelector('button, a')).toBeNull()
  expect(container.textContent).not.toContain('Request access')
})
