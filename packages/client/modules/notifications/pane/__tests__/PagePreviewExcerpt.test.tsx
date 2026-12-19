import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import PagePreviewExcerpt from '../PagePreviewExcerpt'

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

const renderExcerpt = (markdown: string) => {
  act(() => root.render(<PagePreviewExcerpt markdown={markdown} />))
  return container.firstElementChild
}

test('draws paragraphs and lists as plain text with no links', () => {
  const excerpt = renderExcerpt(
    '# Q4 plan\n\nGoals for [Q4](https://x.test): **ship** it.\n\n- Registry GA\n- [Onboarding](https://x.test/onboarding)'
  )!
  expect(container.querySelector('a')).toBeNull()
  const [paragraph, list] = Array.from(excerpt.children)
  expect(paragraph!.tagName).toBe('P')
  expect(paragraph!.textContent).toBe('Goals for Q4: ship it.')
  expect(list!.tagName).toBe('UL')
  const items = Array.from(list!.querySelectorAll('li'))
  expect(items.map(({textContent}) => textContent)).toEqual(['Registry GA', 'Onboarding'])
})

test('a heading reads in bold and an ordered list is numbered', () => {
  const excerpt = renderExcerpt('\n\n## Escalation\n\n1. Page the on-call\n2. Open an incident')!
  const [heading, list] = Array.from(excerpt.children)
  expect(heading!.tagName).toBe('P')
  expect(heading!.textContent).toBe('Escalation')
  expect(heading!.className.split(' ')).toContain('font-semibold')
  expect(list!.tagName).toBe('OL')
  expect(list!.querySelectorAll('li')).toHaveLength(2)
})

test('draws nothing without blocks', () => {
  renderExcerpt('# Q4 plan')
  expect(container.innerHTML).toBe('')
})
