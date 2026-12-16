import type {JSONContent} from '@tiptap/core'
import {getPageMarkdownBlocks, PAGE_BLOCK_SEPARATOR} from '../getPageMarkdownBlocks'
import {getPageMentionExcerpt} from '../getPageMentionExcerpt'

const ANA_ID = 'local|ana'
const BO_ID = 'local|bo'

const text = (value: string): JSONContent => ({type: 'text', text: value})
const mention = (userId: string, label: string): JSONContent => ({
  type: 'pageUserMention',
  attrs: {id: userId, label}
})
const paragraph = (...content: JSONContent[]): JSONContent =>
  content.length ? {type: 'paragraph', content} : {type: 'paragraph'}
const titleBlock: JSONContent = {type: 'heading', attrs: {level: 1}, content: [text('Roadmap')]}
const pageOf = (...blocks: JSONContent[]): JSONContent => ({type: 'doc', content: blocks})
const excerptOf = (...blocks: JSONContent[]) =>
  getPageMarkdownBlocks(blocks).join(PAGE_BLOCK_SEPARATOR)

const nextBlock = paragraph(text('Next'))
const contextBlock = paragraph(text('The integration platform lands in Now.'))
const anaMentionBlock = paragraph(
  text('Timeline retros: '),
  mention(ANA_ID, 'Ana'),
  text(' can you run the pilot?')
)
const anaAgainBlock = paragraph(mention(ANA_ID, 'Ana'), text(' again'))

test('the block with the first mention and the text block before it', () => {
  const page = pageOf(titleBlock, nextBlock, contextBlock, anaMentionBlock, anaAgainBlock)

  const excerpt = getPageMentionExcerpt(page, ANA_ID)

  expect(excerpt).toBe(excerptOf(contextBlock, anaMentionBlock))
  expect(excerpt).toContain('Ana')
})

test('a mention in a list item is its paragraph, not the list', () => {
  const firstItemParagraph = paragraph(text('Ship the pilot'))
  const secondItemParagraph = paragraph(text('Ask '), mention(ANA_ID, 'Ana'))
  const thirdItemParagraph = paragraph(text('Write it up'))
  const page = pageOf(titleBlock, {
    type: 'bulletList',
    content: [firstItemParagraph, secondItemParagraph, thirdItemParagraph].map((itemParagraph) => ({
      type: 'listItem',
      content: [itemParagraph]
    }))
  })

  expect(getPageMentionExcerpt(page, ANA_ID)).toBe(
    excerptOf(firstItemParagraph, secondItemParagraph)
  )
})

test('empty paragraphs and images are skipped looking back', () => {
  const page = pageOf(
    titleBlock,
    contextBlock,
    paragraph(),
    {type: 'imageBlock', attrs: {src: 'https://example.com/roadmap.png', alt: 'Roadmap'}},
    paragraph(text('   ')),
    anaMentionBlock
  )

  expect(getPageMentionExcerpt(page, ANA_ID)).toBe(excerptOf(contextBlock, anaMentionBlock))
})

test('the title is never the block before', () => {
  const page = pageOf(titleBlock, anaMentionBlock)

  expect(getPageMentionExcerpt(page, ANA_ID)).toBe(excerptOf(anaMentionBlock))
})

test('a mention in the title is the title alone', () => {
  const titleWithMention: JSONContent = {
    type: 'heading',
    attrs: {level: 1},
    content: [text('Roadmap for '), mention(ANA_ID, 'Ana')]
  }
  const page = pageOf(titleWithMention, contextBlock, anaAgainBlock)

  expect(getPageMentionExcerpt(page, ANA_ID)).toBe(excerptOf(titleWithMention))
})

test("other people's mentions don't count", () => {
  const boMentionBlock = paragraph(text('Ask '), mention(BO_ID, 'Bo'))
  const page = pageOf(titleBlock, contextBlock, boMentionBlock, anaMentionBlock)

  expect(getPageMentionExcerpt(page, ANA_ID)).toBe(excerptOf(boMentionBlock, anaMentionBlock))
})

test('a mention before it counts as the text block before', () => {
  const boOnlyBlock = paragraph(mention(BO_ID, 'Bo'))
  const page = pageOf(titleBlock, contextBlock, boOnlyBlock, anaMentionBlock)

  expect(getPageMentionExcerpt(page, ANA_ID)).toBe(excerptOf(boOnlyBlock, anaMentionBlock))
})

test('no mention gives null', () => {
  const page = pageOf(titleBlock, contextBlock, paragraph(mention(BO_ID, 'Bo')))

  expect(getPageMentionExcerpt(page, ANA_ID)).toBeNull()
})

test('an empty document gives null', () => {
  expect(getPageMentionExcerpt({type: 'doc'}, ANA_ID)).toBeNull()
})
