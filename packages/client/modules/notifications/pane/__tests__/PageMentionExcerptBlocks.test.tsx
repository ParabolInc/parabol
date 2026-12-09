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
  expect(classesOf(blockBefore!)).not.toContain('bg-accent-active/8')
  expect(mentionBlock!.textContent).toBe('Timeline retros: @Jordan can you run the pilot?')
  expect(classesOf(mentionBlock!)).toContain('bg-accent-active/8')
  expect(classesOf(mentionBlock!)).toContain('ring-accent-active/60')
  expect(mentionBlock!.className).not.toContain('accent-strong')
  expect(classesOf(mentionBlock!)).not.toContain('text-fg-secondary')
})

const blockBeforeClasses = ['m-0', 'mb-2', 'text-sm', 'leading-[22px]', 'wrap-break-word']
const mentionBlockClasses = [
  'm-0',
  'wrap-break-word',
  '-mx-3',
  'rounded-[10px]',
  'bg-accent-active/8',
  'px-3',
  'py-1.5',
  'text-fg-primary',
  'text-sm',
  'leading-[22px]',
  'ring-[1.5px]',
  'ring-accent-active/60',
  'ring-inset',
  'dark:bg-accent-active/14'
]

test.each([
  {
    caseName: 'a paragraph before a paragraph mention',
    markdown: `Before.\n\n${mentionLine}`,
    expectedBefore: [...blockBeforeClasses, 'text-fg-secondary'],
    expectedMention: mentionBlockClasses
  },
  {
    caseName: 'a heading before a heading mention',
    markdown: '## Next\n\n# Roadmap for [@ id="u1" label="Jordan"]',
    expectedBefore: [...blockBeforeClasses, 'font-semibold', 'text-fg-primary'],
    expectedMention: [...mentionBlockClasses, 'font-semibold']
  }
])(
  'keeps every class of both blocks for $caseName',
  ({markdown, expectedBefore, expectedMention}) => {
    const [blockBefore, mentionBlock] = renderBlocks(markdown)
    expect(classesOf(blockBefore!).sort()).toEqual([...expectedBefore].sort())
    expect(classesOf(mentionBlock!).sort()).toEqual([...expectedMention].sort())
  }
)

test('draws both blocks inside one column straight under the breadcrumb', () => {
  renderBlocks(`The platform lands in Now.\n\n${mentionLine}`)
  expect(classesOf(container.firstElementChild!).sort()).toEqual(['flex', 'flex-col'])
})

test('wraps a long unbroken word inside both blocks', () => {
  const unbrokenWord = 'n19-'.repeat(60)
  const [blockBefore, mentionBlock] = renderBlocks(
    `${unbrokenWord}\n\n${unbrokenWord} [@ id="u1" label="Jordan"]`
  )
  expect(classesOf(blockBefore!)).toContain('wrap-break-word')
  expect(classesOf(mentionBlock!)).toContain('wrap-break-word')
})

test('a single block is the highlighted mention block', () => {
  const blocks = renderBlocks(mentionLine)
  expect(blocks).toHaveLength(1)
  expect(classesOf(blocks[0]!)).toContain('bg-accent-active/8')
  expect(blocks[0]!.textContent).toBe('Timeline retros: @Jordan can you run the pilot?')
})

test('a heading block is bold', () => {
  const [mentionBlock] = renderBlocks('# Roadmap for [@ id="u1" label="Jordan"]')
  expect(mentionBlock!.textContent).toBe('Roadmap for @Jordan')
  expect(classesOf(mentionBlock!)).toContain('font-semibold')
  expect(classesOf(mentionBlock!)).toContain('bg-accent-active/8')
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
  expect(container.innerHTML).not.toContain('bg-accent-active/8')
})

test('draws nothing when neither block can be read', () => {
  renderBlocks('<div>Banner</div>')
  expect(container.innerHTML).toBe('')
})
