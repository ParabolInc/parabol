import type {afterLoadDocumentPayload, Extension} from '@hocuspocus/server'
import type RedisClient from 'ioredis'
import * as Y from 'yjs'
import {appendRow, getRowData} from '../../../../client/tiptap/extensions/database/data'
import {CipherId} from '../../CipherId'
import {afterLoadDocument, afterUnloadDocument} from '../afterLoadDocument'
import type {YjsContext} from '../authenticateYjsConnection'
import {takeNewPageMentions} from '../pageMentionTracker'
import {RedisServerAffinity} from '../RedisServerAffinity'
import {SafeHocuspocus} from '../SafeHocuspocus'
import {asUser, mentionElement, paragraphElement} from './yjsMentionFixtures'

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

let pageCount = 0
const nextPageDocumentName = () => CipherId.toClient(++pageCount, 'page')

const pageWithMentionOf = (mentionedUserId: string) => {
  const document = new Y.Doc()
  document.getXmlFragment('default').insert(0, [paragraphElement(mentionElement(mentionedUserId))])
  return document
}

const loadPage = (documentName: string, document: Y.Doc) =>
  afterLoadDocument!({documentName, document} as unknown as afterLoadDocumentPayload)

const addMentionAsEditor = (document: Y.Doc, mentionedUserId: string) => {
  document.transact(() => {
    const fragment = document.getXmlFragment('default')
    fragment.insert(fragment.length, [paragraphElement(mentionElement(mentionedUserId))])
  }, asUser(EDITOR_ID))
}

test("the Page's mentions as loaded are the baseline, and a mention added later is new", async () => {
  const documentName = nextPageDocumentName()
  const document = pageWithMentionOf('ana')
  await loadPage(documentName, document)

  document.transact(() => {
    const fragment = document.getXmlFragment('default')
    fragment.delete(0, 1)
    fragment.insert(0, [paragraphElement(mentionElement('ana'))])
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

test('a page reopened while its unload is still finishing is observed and keeps renewing its lock', async () => {
  const documentName = nextPageDocumentName()
  const unloadStartSignal = Promise.withResolvers<void>()
  const slowUnsubscribe: Extension = {
    priority: 1001,
    afterUnloadDocument: async () => {
      unloadStartSignal.resolve()
      await new Promise((resolve) => setImmediate(resolve))
    }
  }
  let onLockRefresh = () => {}
  const fakeRedis = {
    subscribe: () => Promise.resolve(),
    on: () => {},
    del: () => Promise.resolve(1),
    publish: () => Promise.resolve(1),
    set: () => {
      onLockRefresh()
      return Promise.resolve('OK')
    }
  }
  const affinity = new RedisServerAffinity({
    redis: {duplicate: () => fakeRedis} as unknown as RedisClient,
    serverId: 'server1',
    lockTTL: 20,
    pack: (message) => JSON.stringify(message),
    unpack: (packedMessage) => JSON.parse(packedMessage.toString())
  })
  const hocuspocus = new SafeHocuspocus<YjsContext>({
    quiet: true,
    afterLoadDocument,
    afterUnloadDocument,
    extensions: [slowUnsubscribe, affinity]
  })

  const firstConnection = await hocuspocus.openDirectConnection(documentName, {userId: EDITOR_ID})
  const firstDisconnect = firstConnection.disconnect()
  await unloadStartSignal.promise
  const reopenedConnection = await hocuspocus.openDirectConnection(documentName, {
    userId: EDITOR_ID
  })
  await firstDisconnect
  await hocuspocus.unloadingDocuments.get(documentName)

  let addedRowId = ''
  await reopenedConnection.transact((document) => {
    addedRowId = appendRow(document)
  })
  const addedRow = getRowData(reopenedConnection.document!, addedRowId)
  expect(addedRow?.get('_createdBy')).toBe(EDITOR_ID)

  await new Promise<void>((resolve) => {
    onLockRefresh = resolve
  })
  await reopenedConnection.disconnect()
})
