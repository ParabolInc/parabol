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

test.each(['', null])('an untitled Page reads <Untitled> (title %p)', (title) => {
  renderNotice(title)
  expect(container.querySelector('b')!.textContent).toBe('<Untitled>')
  expect(container.textContent).toBe('<Untitled> · You no longer have access to this Page')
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
