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

const classesOf = (element: Element) => element.className.split(' ')

test('draws paragraphs and lists as plain text with no links', () => {
  const excerpt = renderExcerpt(
    '# Q4 plan\n\nGoals for [Q4](https://x.test): **ship** it.\n\n- Registry GA\n- [Onboarding](https://x.test/onboarding)'
  )!
  expect(container.querySelector('a')).toBeNull()
  expect(classesOf(excerpt)).toEqual(
    expect.arrayContaining(['mt-2', 'flex', 'flex-col', 'gap-2', 'text-sm', 'leading-[22px]'])
  )
  const [paragraph, list] = Array.from(excerpt.children)
  expect(paragraph!.tagName).toBe('P')
  expect(paragraph!.textContent).toBe('Goals for Q4: ship it.')
  expect(classesOf(paragraph!)).toEqual(
    expect.arrayContaining(['m-0', 'line-clamp-3', 'text-fg-primary'])
  )
  expect(classesOf(paragraph!)).not.toContain('font-semibold')
  expect(list!.tagName).toBe('UL')
  expect(classesOf(list!)).toEqual(expect.arrayContaining(['m-0', 'pl-5', 'text-fg-secondary']))
  const items = Array.from(list!.querySelectorAll('li'))
  expect(items.map(({textContent}) => textContent)).toEqual(['Registry GA', 'Onboarding'])
  expect(items[0]!.firstElementChild!.className).toBe('line-clamp-2')
})

test('a heading reads in bold and an ordered list is numbered', () => {
  const excerpt = renderExcerpt('\n\n## Escalation\n\n1. Page the on-call\n2. Open an incident')!
  const [heading, list] = Array.from(excerpt.children)
  expect(heading!.tagName).toBe('P')
  expect(heading!.textContent).toBe('Escalation')
  expect(classesOf(heading!)).toContain('font-semibold')
  expect(list!.tagName).toBe('OL')
  expect(list!.querySelectorAll('li')).toHaveLength(2)
})

test('draws nothing without blocks', () => {
  renderExcerpt('# Q4 plan')
  expect(container.innerHTML).toBe('')
})
