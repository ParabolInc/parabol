import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {commitMutation as commitMutationReal} from 'react-relay'
import type Atmosphere from '../../../Atmosphere'
import {startUpload} from '../../../tiptap/extensions/fileUpload/uploadRegistry'
import SupportPendingMessageRow from '../SupportPendingMessageRow'
import {
  discardPendingMessage,
  enqueueSupportMessage,
  getPendingMessages,
  type PendingSupportMessage,
  registerSupportDraftBox
} from '../supportSendQueue'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  commitMutation: jest.fn(() => ({dispose: () => {}}))
}))
jest.mock('../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: jest.fn()}, authObj: {sub: 'user-1'}})
}))
jest.mock('../../../hooks/useSignInAndReturn', () => ({useSignInAndReturn: () => () => {}}))

const commitMutation = jest.mocked(commitMutationReal)
const atmosphere = {eventEmitter: {emit: jest.fn()}} as unknown as Atmosphere
const threadId = 'supportThread:pendingRow'
let uploadCount = 0

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  getPendingMessages(threadId).forEach(({id}) => act(() => discardPendingMessage(id)))
  act(() => root.unmount())
  container.remove()
})

const queueAttachmentMessage = (caption: string | null = 'Look', isFile = false) => {
  const localSrc = `blob:https://parabol.test/pending-row-shot-${++uploadCount}`
  startUpload(atmosphere, {
    localSrc,
    file: isFile
      ? new File(['zip'], 'logs.zip', {type: 'application/zip'})
      : new File(['png'], 'shot.png', {type: 'image/png'}),
    targetType: isFile ? 'file' : 'image',
    assetScope: 'Support',
    scopeKey: threadId
  })
  const [, uploadConfig] = commitMutation.mock.calls.at(-1)!
  act(() =>
    enqueueSupportMessage(atmosphere, {
      threadId,
      isInternal: false,
      contentJSON: {
        type: 'doc',
        content: [
          ...(caption ? [{type: 'paragraph', content: [{type: 'text', text: caption}]}] : []),
          isFile
            ? {
                type: 'fileBlock',
                attrs: {src: localSrc, name: 'logs.zip', size: 3, fileType: 'application/zip'}
              }
            : {type: 'imageBlock', attrs: {src: localSrc}}
        ]
      },
      localSrcs: [localSrc],
      author: {name: 'You', picture: 'https://parabol.test/you.png'}
    })
  )
  return uploadConfig
}

const renderRow = async (message: PendingSupportMessage, isBehindEarlierMessage = false) => {
  await act(async () => {
    root.render(
      <SupportPendingMessageRow message={message} isBehindEarlierMessage={isBehindEarlierMessage} />
    )
  })
}

test('a waiting row shows who wrote it, no time, and says it posts when the image is up', async () => {
  queueAttachmentMessage()
  await renderRow(getPendingMessages(threadId)[0]!)
  expect(container.textContent).toContain('You')
  expect(container.textContent).toContain('Look')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Posting when the image finishes uploading'
  )
  expect(container.querySelector('img')?.hasAttribute('data-uploading')).toBe(true)
  expect(container.querySelector('[role="alert"]')).toBeNull()
})

test('a row behind another says it waits for it', async () => {
  act(() =>
    enqueueSupportMessage(atmosphere, {
      threadId,
      isInternal: false,
      contentJSON: {
        type: 'doc',
        content: [{type: 'paragraph', content: [{type: 'text', text: 'Hi'}]}]
      },
      localSrcs: [],
      author: {name: 'You', picture: 'https://parabol.test/you.png'}
    })
  )
  await renderRow({...getPendingMessages(threadId)[0]!, status: 'waiting'}, true)
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Posting after your earlier message'
  )
})

test('a failed upload fades the image, stops its shimmer and offers Try again and Post without it', async () => {
  const uploadConfig = queueAttachmentMessage()
  act(() =>
    uploadConfig.onCompleted?.(null as never, [{message: "Parabol can't read that image"}] as never)
  )
  await renderRow(getPendingMessages(threadId)[0]!)
  const alert = container.querySelector('[role="alert"]')!
  expect(alert.textContent).toContain("Not posted: the image didn't upload")
  const buttons = Array.from(alert.querySelectorAll('button')).map(({textContent}) => textContent)
  expect(buttons).toEqual(['Try again', 'Post without it'])
  const image = container.querySelector('img')!
  expect(image.hasAttribute('data-uploading')).toBe(false)
  expect(image.closest('.opacity-45')).not.toBeNull()
  expect(container.querySelector('[role="status"]')).toBeNull()
})

test('Discard drops the row and puts the caret back in the reply box', async () => {
  const focus = jest.fn()
  const unregister = registerSupportDraftBox(threadId, {
    canTakeDraft: () => true,
    canWriteNotes: false,
    restore: jest.fn(() => true),
    focus
  })
  const uploadConfig = queueAttachmentMessage(null)
  act(() =>
    uploadConfig.onCompleted?.(null as never, [{message: "Parabol can't read that image"}] as never)
  )
  const message = getPendingMessages(threadId)[0]!
  await renderRow(message)
  const discardButton = Array.from(container.querySelectorAll('button')).find(
    ({textContent}) => textContent === 'Post without it' || textContent === 'Discard'
  )!
  expect(discardButton.textContent).toBe('Discard')
  await act(async () => discardButton.click())
  expect(getPendingMessages(threadId)).toEqual([])
  expect(focus).toHaveBeenCalledTimes(1)
  unregister()
})

test('a row waiting for a file says it posts when the file is up, with the file row shimmering', async () => {
  queueAttachmentMessage('Logs attached', true)
  await renderRow(getPendingMessages(threadId)[0]!)
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Posting when the file finishes uploading'
  )
  const fileRow = container.querySelector('[data-uploading]')
  expect(fileRow?.textContent).toContain('logs.zip')
})

test('a failed file fades and offers Try again and Post without it', async () => {
  const uploadConfig = queueAttachmentMessage('Logs attached', true)
  act(() => uploadConfig.onCompleted?.(null as never, [{message: 'Upload failed'}] as never))
  await renderRow(getPendingMessages(threadId)[0]!)
  const alert = container.querySelector('[role="alert"]')!
  expect(alert.textContent).toContain("Not posted: the file didn't upload")
  const buttons = Array.from(alert.querySelectorAll('button')).map(({textContent}) => textContent)
  expect(buttons).toEqual(['Try again', 'Post without it'])
  expect(container.querySelector('[data-uploading]')).toBeNull()
  expect(
    Array.from(container.querySelectorAll('.opacity-45')).some(({textContent}) =>
      textContent?.includes('logs.zip')
    )
  ).toBe(true)
})
