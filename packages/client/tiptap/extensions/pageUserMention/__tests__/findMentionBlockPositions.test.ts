import type {JSONContent} from '@tiptap/core'
import {schema} from '../../../blockMove/__tests__/blockMoveTestHelpers'
import {findMentionBlockPositions} from '../findMentionBlockPositions'

const ANA_ID = 'local|ana'
const BO_ID = 'local|bo'

const text = (value: string): JSONContent => ({type: 'text', text: value})
const mention = (userId: string, label: string): JSONContent => ({
  type: 'pageUserMention',
  attrs: {id: userId, label}
})
const title = (...content: JSONContent[]): JSONContent => ({
  type: 'heading',
  attrs: {level: 1},
  content
})
const paragraph = (...content: JSONContent[]): JSONContent => ({type: 'paragraph', content})
const bulletList = (...itemParagraphs: JSONContent[]): JSONContent => ({
  type: 'bulletList',
  content: itemParagraphs.map((itemParagraph) => ({type: 'listItem', content: [itemParagraph]}))
})
const pageOf = (...blocks: JSONContent[]) => schema.nodeFromJSON({type: 'doc', content: blocks})

test('finds the paragraph holding the first mention of that person', () => {
  const doc = pageOf(
    title(text('Roadmap')),
    paragraph(text('Intro')),
    paragraph(text('Ask '), mention(BO_ID, 'Bo')),
    paragraph(text('Ask '), mention(ANA_ID, 'Ana')),
    paragraph(text('Again '), mention(ANA_ID, 'Ana'))
  )

  const positions = findMentionBlockPositions(doc, ANA_ID)

  expect(positions).toHaveLength(1)
  expect(doc.nodeAt(positions[0]!)).toBe(doc.child(3))
})

test('a mention in a list item gives its paragraph', () => {
  const doc = pageOf(
    title(text('Roadmap')),
    bulletList(paragraph(text('Ship the pilot')), paragraph(text('Ask '), mention(ANA_ID, 'Ana')))
  )

  const [position] = findMentionBlockPositions(doc, ANA_ID)

  expect(doc.nodeAt(position!)?.type.name).toBe('paragraph')
  expect(doc.resolve(position!).parent.type.name).toBe('listItem')
  expect(doc.nodeAt(position!)?.textContent).toBe('Ask ')
})

test('a mention in the title gives the title', () => {
  const doc = pageOf(
    title(text('Roadmap for '), mention(ANA_ID, 'Ana')),
    paragraph(text('Ask '), mention(ANA_ID, 'Ana'))
  )

  expect(findMentionBlockPositions(doc, ANA_ID)).toEqual([0])
  expect(doc.nodeAt(0)).toBe(doc.child(0))
})

test('nobody mentioned gives none', () => {
  const doc = pageOf(
    title(text('Roadmap')),
    paragraph(text('Intro')),
    paragraph(text('Ask '), mention(BO_ID, 'Bo'))
  )

  expect(findMentionBlockPositions(doc, ANA_ID)).toEqual([])
})

test('matches the person by id, not by the name shown', () => {
  const doc = pageOf(title(text('Roadmap')), paragraph(text('Ask '), mention(BO_ID, 'Ana')))

  expect(findMentionBlockPositions(doc, ANA_ID)).toEqual([])
  expect(findMentionBlockPositions(doc, BO_ID)).toHaveLength(1)
})
