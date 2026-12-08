import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import PageMentionExcerptBlocks from '../PageMentionExcerptBlocks'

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

const renderBlocks = (markdown: string) => {
  act(() => root.render(<PageMentionExcerptBlocks markdown={markdown} />))
  return Array.from(container.querySelectorAll('p'))
}

const classesOf = (element: Element) => element.className.split(' ')

const mentionLine = 'Timeline retros: [@ id="u1" label="Jordan"] can you run the pilot?'

test('draws the block before in secondary text and the mention block highlighted', () => {
  const [blockBefore, mentionBlock] = renderBlocks(`The platform lands in Now.\n\n${mentionLine}`)
  expect(container.querySelectorAll('p')).toHaveLength(2)
  expect(blockBefore!.textContent).toBe('The platform lands in Now.')
  expect(classesOf(blockBefore!)).toContain('text-fg-secondary')
  expect(classesOf(blockBefore!)).not.toContain('bg-callout-info-fill')
  expect(mentionBlock!.textContent).toBe('Timeline retros: @Jordan can you run the pilot?')
  expect(classesOf(mentionBlock!)).toContain('bg-callout-info-fill')
  expect(mentionBlock!.className).toContain('--color-accent-strong')
  expect(classesOf(mentionBlock!)).not.toContain('text-fg-secondary')
})

test('draws both blocks inside one column under the breadcrumb', () => {
  renderBlocks(`The platform lands in Now.\n\n${mentionLine}`)
  expect(classesOf(container.firstElementChild!)).toEqual(
    expect.arrayContaining(['mt-2', 'flex', 'flex-col'])
  )
})

test('a single block is the highlighted mention block', () => {
  const blocks = renderBlocks(mentionLine)
  expect(blocks).toHaveLength(1)
  expect(classesOf(blocks[0]!)).toContain('bg-callout-info-fill')
  expect(blocks[0]!.textContent).toBe('Timeline retros: @Jordan can you run the pilot?')
})

test('a heading block is bold', () => {
  const [mentionBlock] = renderBlocks('# Roadmap for [@ id="u1" label="Jordan"]')
  expect(mentionBlock!.textContent).toBe('Roadmap for @Jordan')
  expect(classesOf(mentionBlock!)).toContain('font-semibold')
  expect(classesOf(mentionBlock!)).toContain('bg-callout-info-fill')
})

test('a heading before the mention is bold and in primary text', () => {
  const [blockBefore, mentionBlock] = renderBlocks(`## Next\n\n${mentionLine}`)
  expect(classesOf(blockBefore!)).toEqual(
    expect.arrayContaining(['font-semibold', 'text-fg-primary'])
  )
  expect(classesOf(blockBefore!)).not.toContain('text-fg-secondary')
  expect(classesOf(mentionBlock!)).not.toContain('font-semibold')
})

test('a block before that holds a blank line stays whole', () => {
  const [blockBefore, mentionBlock] = renderBlocks(
    `\`\`\`\npnpm build\n\npnpm test\n\`\`\`\n\n${mentionLine}`
  )
  expect(blockBefore!.textContent).toBe('pnpm build pnpm test')
  expect(mentionBlock!.textContent).toBe('Timeline retros: @Jordan can you run the pilot?')
})

test('a mention block the parser drops highlights nothing', () => {
  const blocks = renderBlocks('Before.\n\n<div>Banner</div>')
  expect(blocks).toHaveLength(1)
  expect(blocks[0]!.textContent).toBe('Before.')
  expect(classesOf(blocks[0]!)).toContain('text-fg-secondary')
  expect(container.innerHTML).not.toContain('bg-callout-info-fill')
})

test('draws nothing when neither block can be read', () => {
  renderBlocks('<div>Banner</div>')
  expect(container.innerHTML).toBe('')
})
