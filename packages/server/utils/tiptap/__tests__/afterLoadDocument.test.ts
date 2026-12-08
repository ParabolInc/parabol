import type {afterLoadDocumentPayload} from '@hocuspocus/server'
import * as Y from 'yjs'
import {CipherId} from '../../CipherId'
import {afterLoadDocument} from '../afterLoadDocument'
import {takeNewPageMentions} from '../pageMentionTracker'

const {getData: actualGetData} = jest.requireActual<
  typeof import('../../../../client/tiptap/extensions/database/data')
>('../../../../client/tiptap/extensions/database/data')
const mockGetData = jest.fn(actualGetData)

jest.mock('../../../../client/tiptap/extensions/database/data', () => ({
  ...jest.requireActual<typeof import('../../../../client/tiptap/extensions/database/data')>(
    '../../../../client/tiptap/extensions/database/data'
  ),
  getData: (document: Y.Doc) => mockGetData(document)
}))
jest.mock('../handleAddedPageLinks', () => ({handleAddedPageLinks: () => {}}))
jest.mock('../handleDeletedPageLinks', () => ({handleDeletedPageLinks: () => {}}))
jest.mock('../rehostExternalAssets', () => ({rehostExternalAssets: () => {}}))
jest.mock('../removeClientThinkingBlocks', () => ({removeClientThinkingBlocks: () => {}}))
jest.mock('../syncPageEmbeds', () => ({syncPageEmbeds: async () => {}}))
jest.mock('../syncPageUserMentionNames', () => ({syncPageUserMentionNames: async () => {}}))

const EDITOR_ID = 'editor'
const asUser = (userId: string) => ({source: 'connection', connection: {context: {userId}}})

let pageCount = 0
const nextPageDocumentName = () => CipherId.toClient(++pageCount, 'page')

const mentionParagraph = (mentionedUserId: string) => {
  const mention = new Y.XmlElement('pageUserMention')
  mention.setAttribute('id', mentionedUserId)
  const paragraph = new Y.XmlElement('paragraph')
  paragraph.insert(0, [mention])
  return paragraph
}

const pageWithMentionOf = (mentionedUserId: string) => {
  const document = new Y.Doc()
  document.getXmlFragment('default').insert(0, [mentionParagraph(mentionedUserId)])
  return document
}

const loadPage = (documentName: string, document: Y.Doc) =>
  afterLoadDocument!({documentName, document} as unknown as afterLoadDocumentPayload)

const addMentionAsEditor = (document: Y.Doc, mentionedUserId: string) => {
  document.transact(() => {
    const fragment = document.getXmlFragment('default')
    fragment.insert(fragment.length, [mentionParagraph(mentionedUserId)])
  }, asUser(EDITOR_ID))
}

test("the Page's mentions as loaded are the baseline, and a mention added later is new", async () => {
  const documentName = nextPageDocumentName()
  const document = pageWithMentionOf('ana')
  await loadPage(documentName, document)

  document.transact(() => {
    const fragment = document.getXmlFragment('default')
    fragment.delete(0, 1)
    fragment.insert(0, [mentionParagraph('ana')])
  }, asUser(EDITOR_ID))
  addMentionAsEditor(document, 'ben')

  expect(takeNewPageMentions(documentName, document)).toEqual([
    {mentionedUserId: 'ben', authorId: EDITOR_ID}
  ])
})

test('a load that fails after the page check leaves nothing tracking mentions', async () => {
  const documentName = nextPageDocumentName()
  const document = pageWithMentionOf('ana')
  mockGetData.mockImplementationOnce(() => {
    throw new Error('data is not a map')
  })

  await expect(loadPage(documentName, document)).rejects.toThrow('data is not a map')

  addMentionAsEditor(document, 'ben')
  expect(takeNewPageMentions(documentName, document)).toEqual([])
})
