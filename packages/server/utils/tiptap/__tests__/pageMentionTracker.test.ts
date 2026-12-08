import {TiptapTransformer} from '@hocuspocus/transformer'
import {serverTipTapExtensions} from 'parabol-client/shared/tiptap/serverTipTapExtensions'
import * as Y from 'yjs'
import {Logger} from '../../Logger'
import {
  collectAddedPageMentions,
  startPageMentionTracking,
  stopPageMentionTracking,
  takeNewPageMentions
} from '../pageMentionTracker'
import {asServer, asUser, mentionElement, paragraphElement} from './yjsMentionFixtures'

const {getPageUserMentionElements: actualGetPageUserMentionElements} = jest.requireActual<
  typeof import('../getPageUserMentionElements')
>('../getPageUserMentionElements')
const {getUserIdFromTransaction: actualGetUserIdFromTransaction} = jest.requireActual<
  typeof import('../getUserIdFromTransaction')
>('../getUserIdFromTransaction')
const mockGetPageUserMentionElements = jest.fn(actualGetPageUserMentionElements)
const mockGetUserIdFromTransaction = jest.fn(actualGetUserIdFromTransaction)

jest.mock('../getPageUserMentionElements', () => ({
  ...jest.requireActual<typeof import('../getPageUserMentionElements')>(
    '../getPageUserMentionElements'
  ),
  getPageUserMentionElements: (fragment: Y.XmlFragment) => mockGetPageUserMentionElements(fragment)
}))
jest.mock('../getUserIdFromTransaction', () => ({
  getUserIdFromTransaction: (transaction: Y.Transaction) =>
    mockGetUserIdFromTransaction(transaction)
}))

const DOCUMENT_NAME = 'page-mention-tracker-test'
const EDITOR_ID = 'editor'
const SECOND_EDITOR_ID = 'second-editor'

const observeMentions = (document: Y.Doc) => {
  document.getXmlFragment('default').observeDeep((events) => {
    events.forEach((event) => collectAddedPageMentions(event, DOCUMENT_NAME))
  })
}

const openPage = (...loadedMentionIds: string[]) => {
  const document = new Y.Doc()
  const fragment = document.getXmlFragment('default')
  if (loadedMentionIds.length > 0) {
    fragment.insert(0, [
      paragraphElement(
        ...loadedMentionIds.map((loadedMentionId) => mentionElement(loadedMentionId))
      )
    ])
  }
  startPageMentionTracking(DOCUMENT_NAME, document)
  observeMentions(document)
  return document
}

const addMention = (document: Y.Doc, mentionedUserId: string, origin: object) => {
  document.transact(() => {
    const fragment = document.getXmlFragment('default')
    fragment.insert(fragment.length, [paragraphElement(mentionElement(mentionedUserId))])
  }, origin)
}

const deleteBlock = (document: Y.Doc, index: number, origin: object) => {
  document.transact(() => {
    document.getXmlFragment('default').delete(index, 1)
  }, origin)
}

const moveFirstBlockToEnd = (document: Y.Doc, origin: object) => {
  document.transact(() => {
    const fragment = document.getXmlFragment('default')
    const firstBlock = fragment.get(0) as Y.XmlElement
    const movedBlock = firstBlock.clone()
    fragment.delete(0, 1)
    fragment.insert(fragment.length, [movedBlock])
  }, origin)
}

const take = (document: Y.Doc) => takeNewPageMentions(DOCUMENT_NAME, document)

let loggedErrors: jest.SpyInstance

beforeEach(() => {
  loggedErrors = jest.spyOn(Logger, 'error').mockImplementation(() => {})
})

afterEach(() => {
  stopPageMentionTracking(DOCUMENT_NAME)
  loggedErrors.mockRestore()
  mockGetPageUserMentionElements.mockClear()
  mockGetUserIdFromTransaction.mockClear()
})

test('a new mention is credited to the person who added it', () => {
  const document = openPage()
  addMention(document, 'ana', asUser(EDITOR_ID))
  expect(take(document)).toEqual([{mentionedUserId: 'ana', authorId: EDITOR_ID}])
})

test('someone already mentioned when the Page loaded is not new after an edit elsewhere', () => {
  const document = openPage('ana')
  document.transact(() => {
    document.getXmlFragment('default').insert(1, [paragraphElement()])
  }, asUser(EDITOR_ID))
  expect(take(document)).toEqual([])
})

test('a later mention of someone already mentioned is new', () => {
  const document = openPage('ana')
  addMention(document, 'ana', asUser(EDITOR_ID))
  expect(take(document)).toEqual([{mentionedUserId: 'ana', authorId: EDITOR_ID}])
})

test('deleting a mention and saving, then adding one, is new again', () => {
  const document = openPage('ana')
  deleteBlock(document, 0, asUser(EDITOR_ID))
  expect(take(document)).toEqual([])
  addMention(document, 'ana', asUser(EDITOR_ID))
  expect(take(document)).toEqual([{mentionedUserId: 'ana', authorId: EDITOR_ID}])
})

test('a second take after the first returns nothing', () => {
  const document = openPage()
  addMention(document, 'ana', asUser(EDITOR_ID))
  take(document)
  expect(take(document)).toEqual([])
})

test('two editors in one save are each credited', () => {
  const document = openPage()
  addMention(document, 'ana', asUser(EDITOR_ID))
  addMention(document, 'bo', asUser(SECOND_EDITOR_ID))
  expect(take(document)).toEqual([
    {mentionedUserId: 'ana', authorId: EDITOR_ID},
    {mentionedUserId: 'bo', authorId: SECOND_EDITOR_ID}
  ])
})

test('the first person to mention someone is credited', () => {
  const document = openPage()
  addMention(document, 'ana', asUser(EDITOR_ID))
  addMention(document, 'ana', asUser(SECOND_EDITOR_ID))
  deleteBlock(document, 0, asUser(SECOND_EDITOR_ID))
  expect(take(document)).toEqual([{mentionedUserId: 'ana', authorId: EDITOR_ID}])
})

test('one person mentioned by two authors in one save keeps one author', () => {
  const document = openPage()
  addMention(document, 'ana', asUser(EDITOR_ID))
  addMention(document, 'ana', asUser(SECOND_EDITOR_ID))
  const newMentions = take(document)
  expect(newMentions).toHaveLength(1)
  expect(newMentions[0]).toEqual({mentionedUserId: 'ana', authorId: EDITOR_ID})
})

test("a mention added by the server is never credited, but a person's later mention of them is new", () => {
  const document = openPage()
  addMention(document, 'ana', asServer())
  expect(take(document)).toEqual([])
  addMention(document, 'ana', asUser(EDITOR_ID))
  expect(take(document)).toEqual([{mentionedUserId: 'ana', authorId: EDITOR_ID}])
})

test('a mention added then deleted before the save is not new', () => {
  const document = openPage()
  addMention(document, 'ana', asUser(EDITOR_ID))
  deleteBlock(document, 0, asUser(EDITOR_ID))
  expect(take(document)).toEqual([])
})

test('moving a paragraph that holds a mention is not new', () => {
  const document = openPage('ana')
  document.getXmlFragment('default').insert(1, [paragraphElement()])
  moveFirstBlockToEnd(document, asUser(EDITOR_ID))
  expect(mockGetUserIdFromTransaction).toHaveBeenCalled()
  expect(take(document)).toEqual([])
})

test('adding one mention of someone while deleting another of them is not new', () => {
  const document = openPage('ana')
  document.transact(() => {
    const fragment = document.getXmlFragment('default')
    fragment.delete(0, 1)
    fragment.insert(0, [paragraphElement(mentionElement('ana'))])
  }, asUser(EDITOR_ID))
  expect(take(document)).toEqual([])
})

test('rewriting a mention to someone else is new', () => {
  const document = openPage('ana')
  const loadedParagraph = document.getXmlFragment('default').get(0) as Y.XmlElement
  const loadedMention = loadedParagraph.get(0) as Y.XmlElement
  document.transact(() => {
    loadedMention.setAttribute('id', 'bo')
  }, asUser(EDITOR_ID))
  expect(take(document)).toEqual([{mentionedUserId: 'bo', authorId: EDITOR_ID}])
})

test('a mention rewritten by the server is never credited', () => {
  const document = openPage('ana')
  const loadedParagraph = document.getXmlFragment('default').get(0) as Y.XmlElement
  const loadedMention = loadedParagraph.get(0) as Y.XmlElement
  document.transact(() => {
    loadedMention.setAttribute('id', 'bo')
  }, asServer())
  expect(take(document)).toEqual([])
  addMention(document, 'bo', asUser(EDITOR_ID))
  expect(take(document)).toEqual([{mentionedUserId: 'bo', authorId: EDITOR_ID}])
})

test("changing only a mention's label is not new", () => {
  const document = openPage()
  addMention(document, 'ana', asServer())
  const addedParagraph = document.getXmlFragment('default').get(0) as Y.XmlElement
  const addedMention = addedParagraph.get(0) as Y.XmlElement
  document.transact(() => {
    addedMention.setAttribute('label', 'Ana Renamed')
  }, asUser(EDITOR_ID))
  expect(take(document)).toEqual([])
})

test('a mention inside an inserted list is found', () => {
  const document = openPage()
  document.transact(() => {
    const listItem = new Y.XmlElement('listItem')
    listItem.insert(0, [paragraphElement(mentionElement('ana'))])
    const bulletList = new Y.XmlElement('bulletList')
    bulletList.insert(0, [listItem])
    document.getXmlFragment('default').insert(0, [bulletList])
  }, asUser(EDITOR_ID))
  expect(take(document)).toEqual([{mentionedUserId: 'ana', authorId: EDITOR_ID}])
})

test('a mention without a string id is ignored', () => {
  const document = openPage()
  const editorDocument = TiptapTransformer.toYdoc(
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {type: 'pageUserMention', attrs: {id: 42, label: 'Numbered'}},
            {type: 'pageUserMention', attrs: {label: 'Missing'}}
          ]
        }
      ]
    },
    'default',
    serverTipTapExtensions
  )
  Y.applyUpdate(document, Y.encodeStateAsUpdate(editorDocument), asUser(EDITOR_ID))
  const mentionIds = actualGetPageUserMentionElements(document.getXmlFragment('default')).map(
    (mention) => mention.getAttribute('id')
  )
  expect(mentionIds).toEqual([42, undefined])
  expect(take(document)).toEqual([])
})

test('at most 500 people wait per Page', () => {
  const document = openPage()
  const mentionedUserIds = Array.from({length: 501}, (_, index) => `person-${index}`)
  document.transact(() => {
    document
      .getXmlFragment('default')
      .insert(0, [
        paragraphElement(
          ...mentionedUserIds.map((mentionedUserId) => mentionElement(mentionedUserId))
        )
      ])
  }, asUser(EDITOR_ID))
  const newMentionedUserIds = take(document).map(({mentionedUserId}) => mentionedUserId)
  expect(newMentionedUserIds).toEqual(mentionedUserIds.slice(0, 500))
})

test('a reload starts from what the Page holds', () => {
  const document = openPage()
  addMention(document, 'ana', asUser(EDITOR_ID))
  stopPageMentionTracking(DOCUMENT_NAME)
  startPageMentionTracking(DOCUMENT_NAME, document)
  moveFirstBlockToEnd(document, asUser(EDITOR_ID))
  addMention(document, 'bo', asUser(SECOND_EDITOR_ID))
  expect(take(document)).toEqual([{mentionedUserId: 'bo', authorId: SECOND_EDITOR_ID}])
})

test('an untracked or stopped Page returns nothing', () => {
  const untrackedDocument = new Y.Doc()
  observeMentions(untrackedDocument)
  addMention(untrackedDocument, 'ana', asUser(EDITOR_ID))
  expect(take(untrackedDocument)).toEqual([])

  const stoppedDocument = openPage()
  stopPageMentionTracking(DOCUMENT_NAME)
  addMention(stoppedDocument, 'ana', asUser(EDITOR_ID))
  expect(take(stoppedDocument)).toEqual([])
})

test('a baseline that fails leaves the Page untracked', () => {
  mockGetPageUserMentionElements.mockImplementationOnce(() => {
    throw new Error('baseline failed')
  })
  const document = new Y.Doc()
  expect(() => startPageMentionTracking(DOCUMENT_NAME, document)).not.toThrow()
  expect(loggedErrors).toHaveBeenCalledTimes(1)
  observeMentions(document)
  addMention(document, 'ana', asUser(EDITOR_ID))
  expect(take(document)).toEqual([])
})

test('an observer error is logged, never thrown', () => {
  const document = openPage()
  mockGetUserIdFromTransaction.mockImplementationOnce(() => {
    throw new Error('origin failed')
  })
  expect(() => addMention(document, 'ana', asUser(EDITOR_ID))).not.toThrow()
  expect(document.getXmlFragment('default').length).toBe(1)
  expect(loggedErrors).toHaveBeenCalledTimes(1)
})

test('a take that fails returns nothing and logs', () => {
  const document = openPage()
  addMention(document, 'ana', asUser(EDITOR_ID))
  mockGetPageUserMentionElements.mockImplementationOnce(() => {
    throw new Error('take failed')
  })
  expect(take(document)).toEqual([])
  expect(loggedErrors).toHaveBeenCalledTimes(1)
})
