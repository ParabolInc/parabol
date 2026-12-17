import '../../../tiptap/extensions/__tests__/installHappyDom'
import type {JSONContent} from '@tiptap/core'
import {act, createElement} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {commitMutation as commitMutationReal} from 'react-relay'
import type Atmosphere from '../../../Atmosphere'
import {
  forgetUpload,
  getUpload,
  startUpload
} from '../../../tiptap/extensions/fileUpload/uploadRegistry'
import getPendingMessageAttachments from '../getPendingMessageAttachments'
import getPendingMessageCopy from '../getPendingMessageCopy'
import {
  discardPendingMessage,
  enqueueSupportMessage,
  getPendingMessages,
  type PendingSupportMessage,
  postPendingMessageWithout,
  registerSupportDraftBox,
  retryPendingMessage
} from '../supportSendQueue'
import useSupportSendQueue from '../useSupportSendQueue'

jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  commitMutation: jest.fn(() => ({dispose: () => {}}))
}))

interface CommitConfig {
  mutation: {params: {name: string}}
  variables: {content?: string; threadId?: string; isInternal?: boolean}
  uploadables?: {file: File}
  onCompleted?: (response: unknown, errors: unknown) => void
  onError?: (error: Error) => void
}

const commitMutation = jest.mocked(commitMutationReal)
const emit = jest.fn()
const atmosphere = {eventEmitter: {emit}} as unknown as Atmosphere
const author = {name: 'You', picture: 'https://parabol.test/avatar.png'}
const hostedUrlFor = (name: string) => `https://parabol.test/assets/Support/abc/assets/${name}.avif`

const commitsOf = (operationName: string) =>
  commitMutation.mock.calls
    .map(([, config]) => config as unknown as CommitConfig)
    .filter(({mutation}) => mutation.params.name === operationName)
const sentMessages = () => commitsOf('useAddSupportMessageMutation')
const sentContents = () =>
  sentMessages().map(({variables}) => JSON.parse(variables.content!) as JSONContent)

let uploadCount = 0
const beginUpload = (name: string, targetType: 'image' | 'file' = 'image') => {
  const localSrc = `blob:https://parabol.test/${name}-${++uploadCount}`
  const file = new File(['bytes'], `${name}.png`, {type: 'image/png'})
  startUpload(atmosphere, {localSrc, file, targetType, assetScope: 'Support', scopeKey: 'x:abc'})
  const uploadCommit = commitsOf('useUploadUserAssetMutation').at(-1)!
  return {
    localSrc,
    file,
    finish: () =>
      act(() => uploadCommit.onCompleted?.({uploadUserAsset: {url: hostedUrlFor(name)}}, null)),
    refuse: (message: string) => act(() => uploadCommit.onCompleted?.(null, [{message}]))
  }
}
const postSent = (index = -1) =>
  act(() => sentMessages().at(index)!.onCompleted?.({addSupportMessage: {}}, null))
const refuseSent = (message: string, index = -1) =>
  act(() => sentMessages().at(index)!.onCompleted?.(null, [{message}]))

const text = (words: string): JSONContent => ({
  type: 'paragraph',
  content: [{type: 'text', text: words}]
})
const image = (src: string): JSONContent => ({type: 'imageBlock', attrs: {src}})
const doc = (...content: JSONContent[]): JSONContent => ({type: 'doc', content})
const getSrcs = (content: JSONContent): string[] =>
  content.attrs?.src
    ? [content.attrs.src]
    : (content.content ?? []).flatMap((child) => getSrcs(child))

let threadCount = 0
const nextThreadId = () => `supportThread:${++threadCount}`
const enqueue = (message: Partial<Omit<PendingSupportMessage, 'id' | 'status'>>) => {
  const queuedMessage = {
    threadId: nextThreadId(),
    isInternal: false,
    contentJSON: doc(text('Hello')),
    localSrcs: [],
    author,
    ...message
  }
  act(() => enqueueSupportMessage(atmosphere, queuedMessage))
  return getPendingMessages(queuedMessage.threadId).at(-1)
}
const usedThreadIds = () => Array.from({length: threadCount}, (_, i) => `supportThread:${i + 1}`)

let root: Root | null = null
const renderHook = <T>(useHook: () => T) => {
  const result = {current: undefined as T}
  const HookHost = () => {
    result.current = useHook()
    return null
  }
  const container = document.createElement('div')
  root = createRoot(container)
  act(() => root!.render(createElement(HookHost)))
  return {result, unmount: () => act(() => root!.unmount())}
}

beforeEach(() => {
  commitMutation.mockClear()
  emit.mockClear()
})

afterEach(() => {
  usedThreadIds().forEach((threadId) => {
    getPendingMessages(threadId).forEach(({id}) => act(() => discardPendingMessage(id)))
  })
  if (root) act(() => root!.unmount())
  root = null
})

test('a message with no uploads is sent at once', () => {
  const message = enqueue({contentJSON: doc(text('Hi there'))})
  expect(message?.status).toBe('sending')
  expect(sentMessages()).toHaveLength(1)
  expect(sentMessages()[0]!.variables).toEqual({
    threadId: message!.threadId,
    content: JSON.stringify(doc(text('Hi there'))),
    isInternal: false
  })
})

test('a message waits for its image, then posts it with the hosted link', () => {
  const screenshot = beginUpload('screenshot')
  const message = enqueue({
    contentJSON: doc(text('Look'), image(screenshot.localSrc)),
    localSrcs: [screenshot.localSrc]
  })
  expect(message?.status).toBe('waiting')
  expect(sentMessages()).toHaveLength(0)
  screenshot.finish()
  expect(sentContents()).toEqual([doc(text('Look'), image(hostedUrlFor('screenshot')))])
})

test('order is kept when the second message’s image finishes first', () => {
  const threadId = nextThreadId()
  const first = beginUpload('first')
  const second = beginUpload('second')
  enqueue({threadId, contentJSON: doc(image(first.localSrc)), localSrcs: [first.localSrc]})
  enqueue({threadId, contentJSON: doc(image(second.localSrc)), localSrcs: [second.localSrc]})
  second.finish()
  expect(sentMessages()).toHaveLength(0)
  first.finish()
  expect(sentContents().map(getSrcs)).toEqual([[hostedUrlFor('first')]])
  postSent()
  expect(sentContents().map(getSrcs)).toEqual([[hostedUrlFor('first')], [hostedUrlFor('second')]])
  postSent()
  expect(getPendingMessages(threadId)).toEqual([])
})

test('a text message sent behind a waiting one waits for it', () => {
  const threadId = nextThreadId()
  const screenshot = beginUpload('screenshot')
  enqueue({
    threadId,
    contentJSON: doc(image(screenshot.localSrc)),
    localSrcs: [screenshot.localSrc]
  })
  const behind = enqueue({threadId, contentJSON: doc(text('One more thing'))})
  expect(behind?.status).toBe('waiting')
  expect(sentMessages()).toHaveLength(0)
  screenshot.finish()
  postSent()
  expect(sentContents().at(-1)).toEqual(doc(text('One more thing')))
})

test('switching threads still posts the message, and its row is back on return', () => {
  const threadId = nextThreadId()
  const screenshot = beginUpload('screenshot')
  const firstVisit = renderHook(() => useSupportSendQueue(threadId, false))
  enqueue({
    threadId,
    contentJSON: doc(image(screenshot.localSrc)),
    localSrcs: [screenshot.localSrc]
  })
  expect(firstVisit.result.current).toHaveLength(1)
  firstVisit.unmount()

  screenshot.finish()
  expect(sentContents().map(getSrcs)).toEqual([[hostedUrlFor('screenshot')]])

  const secondVisit = renderHook(() => useSupportSendQueue(threadId, false))
  expect(secondVisit.result.current.map(({status}) => status)).toEqual(['sending'])
  postSent()
  expect(secondVisit.result.current).toEqual([])
})

test('a posted message forgets its uploads', () => {
  const screenshot = beginUpload('screenshot')
  enqueue({contentJSON: doc(image(screenshot.localSrc)), localSrcs: [screenshot.localSrc]})
  screenshot.finish()
  expect(getUpload(screenshot.localSrc)?.status).toBe('done')
  postSent()
  expect(getUpload(screenshot.localSrc)).toBeUndefined()
})

test('an image the server refuses marks the message failed, with the image copy', () => {
  const heic = beginUpload('photo')
  const message = enqueue({
    contentJSON: doc(text('From my phone'), image(heic.localSrc)),
    localSrcs: [heic.localSrc]
  })
  heic.refuse("Parabol can't read that image")
  const [failedMessage] = getPendingMessages(message!.threadId)
  expect(failedMessage!.status).toBe('failed')
  expect(sentMessages()).toHaveLength(0)
  expect(emit).not.toHaveBeenCalled()
  const copy = getPendingMessageCopy({
    status: failedMessage!.status,
    isBehindEarlierMessage: false,
    ...getPendingMessageAttachments(failedMessage!)
  })
  expect(copy).toEqual({
    statusText: "Not posted: the image didn't upload",
    actions: ['Try again', 'Post without it']
  })
})

test('Try again uploads the kept file again and posts', () => {
  const screenshot = beginUpload('screenshot')
  const message = enqueue({
    contentJSON: doc(image(screenshot.localSrc)),
    localSrcs: [screenshot.localSrc]
  })
  screenshot.refuse('Failed to fetch')
  act(() => retryPendingMessage(atmosphere, message!.id))
  expect(getPendingMessages(message!.threadId)[0]!.status).toBe('waiting')
  const retriedUpload = commitsOf('useUploadUserAssetMutation').at(-1)!
  expect(retriedUpload.uploadables?.file).toBe(screenshot.file)
  act(() => retriedUpload.onCompleted?.({uploadUserAsset: {url: hostedUrlFor('retried')}}, null))
  expect(sentContents().map(getSrcs)).toEqual([[hostedUrlFor('retried')]])
})

test('Post without it removes only the failed image', () => {
  const kept = beginUpload('kept')
  const refused = beginUpload('refused')
  const message = enqueue({
    contentJSON: doc(text('Two shots'), image(kept.localSrc), image(refused.localSrc)),
    localSrcs: [kept.localSrc, refused.localSrc]
  })
  kept.finish()
  refused.refuse("Parabol can't read that image")
  act(() => postPendingMessageWithout(atmosphere, message!.id))
  expect(sentContents()).toEqual([doc(text('Two shots'), image(hostedUrlFor('kept')))])
  expect(getUpload(refused.localSrc)).toBeUndefined()
})

test('Discard is offered when the failed image was the whole message, and drops it', () => {
  const refused = beginUpload('refused')
  const message = enqueue({
    contentJSON: doc(image(refused.localSrc)),
    localSrcs: [refused.localSrc]
  })
  refused.refuse("Parabol can't read that image")
  const [failedMessage] = getPendingMessages(message!.threadId)
  expect(getPendingMessageAttachments(failedMessage!).hasContentBesidesFailed).toBe(false)
  expect(
    getPendingMessageCopy({
      status: 'failed',
      isBehindEarlierMessage: false,
      ...getPendingMessageAttachments(failedMessage!)
    }).actions
  ).toEqual(['Try again', 'Discard'])
  act(() => discardPendingMessage(message!.id))
  expect(getPendingMessages(message!.threadId)).toEqual([])
  expect(getUpload(refused.localSrc)).toBeUndefined()
})

test('discarding a failed message lets the next one post', () => {
  const threadId = nextThreadId()
  const refused = beginUpload('refused')
  const failedMessage = enqueue({
    threadId,
    contentJSON: doc(image(refused.localSrc)),
    localSrcs: [refused.localSrc]
  })
  enqueue({threadId, contentJSON: doc(text('Anyway'))})
  refused.refuse('Failed to fetch')
  expect(sentMessages()).toHaveLength(0)
  act(() => discardPendingMessage(failedMessage!.id))
  expect(sentContents()).toEqual([doc(text('Anyway'))])
})

test('a send failure with an empty box puts the draft back', () => {
  const threadId = nextThreadId()
  const restore = jest.fn(() => true)
  const unregister = registerSupportDraftBox(threadId, {
    canTakeDraft: () => true,
    canWriteNotes: false,
    restore,
    focus: jest.fn()
  })
  const screenshot = beginUpload('screenshot')
  enqueue({
    threadId,
    contentJSON: doc(text('Look'), image(screenshot.localSrc)),
    localSrcs: [screenshot.localSrc]
  })
  screenshot.finish()
  refuseSent('This message is too long')
  expect(restore).toHaveBeenCalledWith(
    expect.objectContaining({contentJSON: doc(text('Look'), image(hostedUrlFor('screenshot')))})
  )
  expect(getPendingMessages(threadId)).toEqual([])
  expect(emit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({message: 'This message is too long'})
  )
  unregister()
})

test('a send failure with a draft in the box keeps the row, Not posted', () => {
  const threadId = nextThreadId()
  const restore = jest.fn(() => true)
  const unregister = registerSupportDraftBox(threadId, {
    canTakeDraft: () => false,
    canWriteNotes: false,
    restore,
    focus: jest.fn()
  })
  const message = enqueue({threadId, contentJSON: doc(text('Hello'))})
  refuseSent('This message is too long')
  expect(restore).not.toHaveBeenCalled()
  expect(getPendingMessages(threadId).map(({status}) => status)).toEqual(['sendFailed'])
  act(() => retryPendingMessage(atmosphere, message!.id))
  expect(sentMessages()).toHaveLength(2)
  unregister()
})

test('a failed internal note is not put in a box that cannot write notes', () => {
  const threadId = nextThreadId()
  const restore = jest.fn(() => true)
  const unregister = registerSupportDraftBox(threadId, {
    canTakeDraft: () => true,
    canWriteNotes: false,
    restore,
    focus: jest.fn()
  })
  enqueue({threadId, isInternal: true, contentJSON: doc(text('Customer is on the old plan'))})
  refuseSent('This message is too long')
  expect(restore).not.toHaveBeenCalled()
  expect(getPendingMessages(threadId).map(({status}) => status)).toEqual(['sendFailed'])
  unregister()
})

test('a failed internal note goes back in a box that can write notes', () => {
  const threadId = nextThreadId()
  const restore = jest.fn(() => true)
  const unregister = registerSupportDraftBox(threadId, {
    canTakeDraft: () => true,
    canWriteNotes: true,
    restore,
    focus: jest.fn()
  })
  enqueue({threadId, isInternal: true, contentJSON: doc(text('Customer is on the old plan'))})
  refuseSent('This message is too long')
  expect(restore).toHaveBeenCalledWith(expect.objectContaining({isInternal: true}))
  unregister()
})

test('two messages that share one upload both post with it', () => {
  const threadId = nextThreadId()
  const screenshot = beginUpload('screenshot')
  const sharedContent = doc(image(screenshot.localSrc))
  enqueue({threadId, contentJSON: sharedContent, localSrcs: [screenshot.localSrc]})
  enqueue({threadId, contentJSON: sharedContent, localSrcs: [screenshot.localSrc]})
  screenshot.finish()
  postSent()
  expect(getPendingMessages(threadId).map(({status}) => status)).toEqual(['sending'])
  expect(sentContents().map(getSrcs)).toEqual([
    [hostedUrlFor('screenshot')],
    [hostedUrlFor('screenshot')]
  ])
  postSent()
  expect(getUpload(screenshot.localSrc)).toBeUndefined()
})

test('Try again on an upload that is gone says so and keeps the row failed', () => {
  const screenshot = beginUpload('screenshot')
  const message = enqueue({
    contentJSON: doc(text('Look'), image(screenshot.localSrc)),
    localSrcs: [screenshot.localSrc]
  })
  screenshot.refuse("Parabol can't read that image")
  act(() => forgetUpload(screenshot.localSrc))
  act(() => retryPendingMessage(atmosphere, message!.id))
  return Promise.resolve().then(() => {
    expect(getPendingMessages(message!.threadId).map(({status}) => status)).toEqual(['failed'])
    expect(emit).toHaveBeenCalledWith(
      'addSnackbar',
      expect.objectContaining({message: expect.stringContaining('Post without it')})
    )
  })
})

test('the browser asks before leaving while a message is queued, and not after', () => {
  const screenshot = beginUpload('screenshot')
  const waitingMessage = {
    threadId: nextThreadId(),
    isInternal: false,
    contentJSON: doc(image(screenshot.localSrc)),
    localSrcs: [screenshot.localSrc],
    author
  }
  const {result} = renderHook(() => useSupportSendQueue(waitingMessage.threadId, false))
  act(() => enqueueSupportMessage(atmosphere, waitingMessage))
  const whileQueued = new Event('beforeunload', {cancelable: true})
  window.dispatchEvent(whileQueued)
  expect(whileQueued.defaultPrevented).toBe(true)
  act(() => discardPendingMessage(result.current[0]!.id))
  const afterDiscard = new Event('beforeunload', {cancelable: true})
  window.dispatchEvent(afterDiscard)
  expect(afterDiscard.defaultPrevented).toBe(false)
})
