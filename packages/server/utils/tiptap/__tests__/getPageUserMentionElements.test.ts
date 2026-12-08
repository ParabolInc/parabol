import {TiptapTransformer} from '@hocuspocus/transformer'
import type {JSONContent} from '@tiptap/core'
import {serverTipTapExtensions} from 'parabol-client/shared/tiptap/serverTipTapExtensions'
import * as Y from 'yjs'
import {getAddedXmlElements} from '../getAddedXmlElements'
import {getPageUserMentionElements, isPageUserMention} from '../getPageUserMentionElements'

const EDITOR_ID = 'user-editor'

const asUser = (userId: string) => ({source: 'connection', connection: {context: {userId}}})
const asServer = () => ({source: 'local', context: {}})

const mentionOf = (id: string): JSONContent => ({
  type: 'pageUserMention',
  attrs: {id, label: `Label of ${id}`}
})

const paragraphOf = (...content: JSONContent[]): JSONContent => ({type: 'paragraph', content})

const fragmentOf = (blocks: JSONContent[]) =>
  TiptapTransformer.toYdoc(
    {type: 'doc', content: blocks},
    'default',
    serverTipTapExtensions
  ).getXmlFragment('default')

const mentionIdsOf = (fragment: Y.XmlFragment) =>
  getPageUserMentionElements(fragment).map((mention) => mention.getAttribute('id'))

const mentionElement = (id: string) => {
  const mention = new Y.XmlElement('pageUserMention')
  mention.setAttribute('id', id)
  return mention
}

const paragraphElement = (...children: Y.XmlElement[]) => {
  const paragraph = new Y.XmlElement('paragraph')
  paragraph.insert(0, children)
  return paragraph
}

test('finds mentions at any depth, in document order', () => {
  const fragment = fragmentOf([
    paragraphOf({type: 'text', text: 'Hi '}, mentionOf('first')),
    {
      type: 'bulletList',
      content: [{type: 'listItem', content: [paragraphOf(mentionOf('second'))]}]
    },
    paragraphOf(mentionOf('third'), {type: 'text', text: ' and '}, mentionOf('fourth'))
  ])

  expect(mentionIdsOf(fragment)).toEqual(['first', 'second', 'third', 'fourth'])
})

test('ignores other inline nodes', () => {
  const fragment = fragmentOf([
    paragraphOf(
      {type: 'mention', attrs: {id: 'task-tag', label: 'Task tag'}},
      {type: 'hardBreak'},
      mentionOf('only-person')
    )
  ])

  expect(mentionIdsOf(fragment)).toEqual(['only-person'])
})

test('getAddedXmlElements finds a mention inserted alone and one inside an inserted paragraph', () => {
  const doc = new Y.Doc()
  const fragment = doc.getXmlFragment('default')
  const existingParagraph = paragraphElement(mentionElement('existing'))
  fragment.insert(0, [existingParagraph])
  const addedMentionIds: unknown[][] = []
  fragment.observeDeep((events) => {
    addedMentionIds.push(
      events.flatMap((event) =>
        getAddedXmlElements(event, isPageUserMention).map((mention) => mention.getAttribute('id'))
      )
    )
  })

  doc.transact(() => {
    existingParagraph.insert(1, [mentionElement('inserted-alone')])
  }, asUser(EDITOR_ID))
  doc.transact(() => {
    fragment.insert(1, [paragraphElement(mentionElement('inside-paragraph'))])
  }, asServer())

  expect(addedMentionIds).toEqual([['inserted-alone'], ['inside-paragraph']])
})
