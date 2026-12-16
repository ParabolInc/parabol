import * as Y from 'yjs'
import notifyPageMentionsReal, {type PageMention} from '../../../notifications/notifyPageMentions'
import logErrorReal from '../../logError'
import {flushPageMentions} from '../flushPageMentions'
import {takeNewPageMentions as takeNewPageMentionsReal} from '../pageMentionTracker'

jest.mock('../../../notifications/notifyPageMentions', () => ({
  __esModule: true,
  default: jest.fn()
}))
jest.mock('../../logError', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../pageMentionTracker', () => ({takeNewPageMentions: jest.fn()}))

const notifyPageMentions = jest.mocked(notifyPageMentionsReal)
const logError = jest.mocked(logErrorReal)
const takeNewPageMentions = jest.mocked(takeNewPageMentionsReal)

const DOCUMENT_NAME = 'page:flush-test'
const PAGE_ID = 42
const NEW_MENTIONS: PageMention[] = [{mentionedUserId: 'orgMate', authorId: 'author'}]

const waitForPendingRejections = () => new Promise((resolve) => setImmediate(resolve))

beforeEach(() => {
  jest.resetAllMocks()
})

test('hands new mentions to notifyPageMentions without waiting', () => {
  const document = new Y.Doc()
  takeNewPageMentions.mockReturnValue(NEW_MENTIONS)
  notifyPageMentions.mockReturnValue(new Promise(() => {}))

  const flushResult = flushPageMentions(DOCUMENT_NAME, document, PAGE_ID)

  expect(flushResult).toBeUndefined()
  expect(takeNewPageMentions).toHaveBeenCalledWith(DOCUMENT_NAME, document)
  expect(notifyPageMentions).toHaveBeenCalledWith(PAGE_ID, NEW_MENTIONS)
})

test('skips the call when there is nothing new', () => {
  takeNewPageMentions.mockReturnValue([])

  flushPageMentions(DOCUMENT_NAME, new Y.Doc(), PAGE_ID)

  expect(takeNewPageMentions).toHaveBeenCalledTimes(1)
  expect(notifyPageMentions).not.toHaveBeenCalled()
})

test('a rejected notify is logged, not thrown', async () => {
  const notifyFailure = new Error('the insert failed')
  takeNewPageMentions.mockReturnValue(NEW_MENTIONS)
  notifyPageMentions.mockRejectedValue(notifyFailure)
  const unhandledRejection = jest.fn()
  process.on('unhandledRejection', unhandledRejection)

  try {
    expect(() => flushPageMentions(DOCUMENT_NAME, new Y.Doc(), PAGE_ID)).not.toThrow()
    await waitForPendingRejections()
  } finally {
    process.off('unhandledRejection', unhandledRejection)
  }

  expect(logError).toHaveBeenCalledWith(notifyFailure, {
    extras: {documentName: DOCUMENT_NAME, pageId: PAGE_ID}
  })
  expect(unhandledRejection).not.toHaveBeenCalled()
})

test('a take that throws is logged, not thrown', () => {
  const takeFailure = new Error('the take failed')
  takeNewPageMentions.mockImplementation(() => {
    throw takeFailure
  })

  expect(() => flushPageMentions(DOCUMENT_NAME, new Y.Doc(), PAGE_ID)).not.toThrow()

  expect(logError).toHaveBeenCalledWith(takeFailure, {extras: {documentName: DOCUMENT_NAME}})
  expect(notifyPageMentions).not.toHaveBeenCalled()
})
