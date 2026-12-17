import '../../__tests__/installHappyDom'
import {Editor} from '@tiptap/core'
import {Document} from '@tiptap/extension-document'
import {Paragraph} from '@tiptap/extension-paragraph'
import {Text} from '@tiptap/extension-text'
import {UndoRedo} from '@tiptap/extensions'
import {closeHistory} from '@tiptap/pm/history'
import {TextSelection} from '@tiptap/pm/state'
import {act} from 'react'
import {commitMutation as commitMutationReal} from 'react-relay'
import type {AssetScopeEnum} from '../../../../__generated__/useUploadUserAssetMutation.graphql'
import type Atmosphere from '../../../../Atmosphere'
import {FileBlockBase} from '../../../../shared/tiptap/extensions/FileBlockBase'
import {happyWindow} from '../../__tests__/installHappyDom'
import {captureVideoFrame as captureVideoFrameReal, type VideoFrame} from '../captureVideoFrame'
import {FileUpload} from '../FileUpload'
import {UploadCanceledError} from '../UploadCanceledError'
import {getLocalPoster, getUploadProgress} from '../uploadProgressStore'
import {uploadUserFile as uploadUserFileReal} from '../uploadUserFile'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  commitMutation: jest.fn(() => ({dispose: () => {}}))
}))

jest.mock('../captureVideoFrame', () => ({captureVideoFrame: jest.fn(async () => null)}))
jest.mock('../uploadUserFile', () => {
  const actual = jest.requireActual('../uploadUserFile')
  return {...actual, uploadUserFile: jest.fn(actual.uploadUserFile)}
})

const commitMutation = jest.mocked(commitMutationReal)
const captureVideoFrame = jest.mocked(captureVideoFrameReal)
const uploadUserFile = jest.mocked(uploadUserFileReal)
const emit = jest.fn()
const atmosphere = {eventEmitter: {emit}} as unknown as Atmosphere

type UploadConfig = {
  variables: {scope: AssetScopeEnum; scopeKey: string}
  uploadables: {file: File}
  onCompleted: (response: unknown, errors: unknown) => void
}

const makeEditor = (
  assetScope: AssetScopeEnum,
  scopeKey: string,
  commit?: jest.Mock,
  directUpload?: {createUpload: jest.Mock; finishUpload: jest.Mock}
) =>
  new Editor({
    extensions: [
      Document,
      Paragraph,
      Text,
      FileBlockBase,
      UndoRedo,
      FileUpload.configure({
        atmosphere,
        assetScope,
        scopeKey,
        highestTier: 'starter',
        commit,
        directUpload
      })
    ]
  })

const getFileRows = (editor: Editor) => {
  const fileRows: Record<string, unknown>[] = []
  editor.state.doc.descendants((node) => {
    if (node.type.name === 'fileBlock') fileRows.push(node.attrs)
  })
  return fileRows
}

const makeUntypedFile = () => new File(['{}'], 'session.har', {type: ''})

beforeEach(() => {
  commitMutation.mockClear()
  captureVideoFrame.mockClear()
  emit.mockClear()
})

test('in a support thread, a file the browser gives no type is uploaded for the server to name', async () => {
  const editor = makeEditor('Support', 'supportThread:abc')
  await act(async () => {
    editor.storage.fileUpload.onUpload(makeUntypedFile(), editor, 'file')
  })
  expect(getFileRows(editor)).toEqual([
    expect.objectContaining({
      name: 'session.har',
      fileType: '',
      src: expect.stringMatching(/^blob:/)
    })
  ])
  const [, uploadConfig] = commitMutation.mock.calls[0]!
  const {variables, uploadables} = uploadConfig as unknown as UploadConfig
  expect(variables).toMatchObject({scope: 'Support', scopeKey: 'supportThread:abc'})
  expect(uploadables.file.name).toBe('session.har')
  expect(emit).not.toHaveBeenCalled()
  editor.destroy()
})

test('on a page, a file with no type is still sent as before, and the server’s refusal removes it', async () => {
  const commit = jest.fn()
  const editor = makeEditor('Page', 'page:1', commit)
  let upload: Promise<void> | undefined
  await act(async () => {
    upload = editor.storage.fileUpload.onUpload(makeUntypedFile(), editor, 'file')
  })
  expect(commit).toHaveBeenCalledTimes(1)
  const [pageUploadConfig] = commit.mock.calls[0]! as [UploadConfig]
  expect(pageUploadConfig.variables).toEqual({scope: 'Page', scopeKey: 'page:1'})
  expect(getFileRows(editor)).toHaveLength(1)
  await act(async () => {
    pageUploadConfig.onCompleted(null, [{message: 'Invalid file type'}])
    await upload
  })
  expect(getFileRows(editor)).toEqual([])
  expect(emit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({message: 'Invalid file type'})
  )
  expect(commitMutation).not.toHaveBeenCalled()
  editor.destroy()
})

const makeGenericFile = () =>
  new File(['{"log":{}}'], 'session.har', {type: 'application/octet-stream'})

test('in a support thread, a generic binary file whose bytes look like text is uploaded, as the server allows', async () => {
  const editor = makeEditor('SupportNote', 'supportThread:abc')
  await act(async () => {
    editor.storage.fileUpload.onUpload(makeGenericFile(), editor, 'file')
  })
  expect(emit).not.toHaveBeenCalled()
  expect(getFileRows(editor)).toEqual([expect.objectContaining({name: 'session.har'})])
  const [, uploadConfig] = commitMutation.mock.calls[0]!
  expect((uploadConfig as unknown as UploadConfig).variables).toMatchObject({
    scope: 'SupportNote'
  })
  editor.destroy()
})

test('in a new conversation’s draft, a generic binary file whose bytes look like text is uploaded to the sender’s folder', async () => {
  const editor = makeEditor('User', 'user-1')
  await act(async () => {
    editor.storage.fileUpload.onUpload(makeGenericFile(), editor, 'file')
  })
  expect(emit).not.toHaveBeenCalled()
  expect(getFileRows(editor)).toEqual([expect.objectContaining({name: 'session.har'})])
  const [, uploadConfig] = commitMutation.mock.calls[0]!
  expect((uploadConfig as unknown as UploadConfig).variables).toEqual({
    file: null,
    scope: 'User',
    scopeKey: 'user-1'
  })
  editor.destroy()
})

test('on a page, a generic binary file whose bytes look like text is still refused before upload', async () => {
  const commit = jest.fn()
  const editor = makeEditor('Page', 'page:1', commit)
  await act(async () => {
    await editor.storage.fileUpload.onUpload(makeGenericFile(), editor, 'file')
  })
  expect(emit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({
      message: 'Expected application/octet-stream but received Json. Is the file extension correct?'
    })
  )
  expect(commit).not.toHaveBeenCalled()
  expect(getFileRows(editor)).toEqual([])
  editor.destroy()
})

const makeVideo = (size: number) => {
  const video = new File(['not really a video'], 'clip.mp4', {type: 'video/mp4'})
  Object.defineProperty(video, 'size', {value: size})
  return video
}

test('on a page, a video past today’s cap starts a direct upload, and one past the direct cap is refused', async () => {
  const commit = jest.fn()
  const createUpload = jest.fn()
  const directUpload = {createUpload, finishUpload: jest.fn()}
  const editor = makeEditor('Page', 'page:1', commit, directUpload)
  await act(async () => {
    editor.storage.fileUpload.onUpload(makeVideo(20_000_000), editor, 'file')
  })
  expect(emit).not.toHaveBeenCalled()
  expect(commit).not.toHaveBeenCalled()
  expect(createUpload.mock.calls[0]![0].variables).toEqual({
    pageId: 'page:1',
    name: 'clip.mp4',
    contentType: 'video/mp4',
    size: 20_000_000
  })
  await act(async () => {
    await editor.storage.fileUpload.onUpload(makeVideo(64_000_001), editor, 'file')
  })
  expect(emit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({
      message: 'The file is too large. Please upgrade for larger file uploads.'
    })
  )
  expect(createUpload).toHaveBeenCalledTimes(1)
  editor.destroy()
})

const playMp4 = () =>
  jest
    .spyOn(happyWindow.HTMLMediaElement.prototype, 'canPlayType')
    .mockImplementation((type: string) => (type === 'video/mp4' ? 'maybe' : ''))

const deferred = <T>() => {
  let resolve: (value: T) => void = () => {}
  let reject: (error: Error) => void = () => {}
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return {promise, resolve, reject}
}

const HOSTED_VIDEO_URL = 'https://parabol.test/assets/Page/1/clip.mp4'
const POSTER_URL = 'https://parabol.test/assets/Page/1/clip-poster.jpg'
const posterImage = new File(['jpeg'], 'clip-poster.jpg', {type: 'image/jpeg'})

const trackVideoAttrHistory = (editor: Editor) => {
  const addToHistoryMetas: unknown[] = []
  editor.on('transaction', ({transaction}) => {
    const videoBefore = transaction.before.firstChild
    const videoAfter = transaction.doc.firstChild
    if (videoBefore?.type.name !== 'fileBlock' || videoAfter?.type.name !== 'fileBlock') return
    const {poster, aspectRatio} = videoBefore.attrs
    if (poster !== videoAfter.attrs.poster || aspectRatio !== videoAfter.attrs.aspectRatio) {
      addToHistoryMetas.push(transaction.getMeta('addToHistory'))
    }
  })
  return addToHistoryMetas
}

test('on a page, a playable video gets its shape at once, and its poster once the video and frame upload', async () => {
  const canPlayType = playMp4()
  captureVideoFrame.mockResolvedValueOnce({image: posterImage, aspectRatio: 0.5625})
  const videoUpload = deferred<string>()
  uploadUserFile.mockReturnValueOnce(videoUpload.promise)
  const commit = jest.fn()
  const createUpload = jest.fn()
  const editor = makeEditor('Page', 'page:1', commit, {createUpload, finishUpload: jest.fn()})
  const addToHistoryMetas = trackVideoAttrHistory(editor)
  await act(async () => {
    editor.storage.fileUpload.onUpload(makeVideo(1_000), editor, 'file')
  })
  expect(captureVideoFrame).toHaveBeenCalledWith(expect.objectContaining({name: 'clip.mp4'}))
  expect(getFileRows(editor)).toEqual([
    expect.objectContaining({
      src: expect.stringMatching(/^blob:/),
      aspectRatio: 0.5625,
      poster: null
    })
  ])
  expect(commit).not.toHaveBeenCalled()
  await act(async () => videoUpload.resolve(HOSTED_VIDEO_URL))
  const [posterUploadConfig] = commit.mock.calls[0]! as [UploadConfig]
  expect(posterUploadConfig.uploadables.file).toBe(posterImage)
  await act(async () => {
    posterUploadConfig.onCompleted({uploadUserAsset: {url: POSTER_URL}}, null)
  })
  expect(getFileRows(editor)).toEqual([
    expect.objectContaining({src: HOSTED_VIDEO_URL, aspectRatio: 0.5625, poster: POSTER_URL})
  ])
  expect(addToHistoryMetas).toEqual([false, false])
  canPlayType.mockRestore()
  editor.destroy()
})

test('on a page, a frame captured after its video lands still gives the hosted video its shape and poster', async () => {
  const canPlayType = playMp4()
  const frameCapture = deferred<VideoFrame | null>()
  captureVideoFrame.mockReturnValueOnce(frameCapture.promise)
  uploadUserFile.mockResolvedValueOnce(HOSTED_VIDEO_URL)
  const commit = jest.fn()
  const createUpload = jest.fn()
  const editor = makeEditor('Page', 'page:1', commit, {createUpload, finishUpload: jest.fn()})
  const addToHistoryMetas = trackVideoAttrHistory(editor)
  await act(async () => {
    await editor.storage.fileUpload.onUpload(makeVideo(1_000), editor, 'file')
  })
  expect(getFileRows(editor)).toEqual([
    expect.objectContaining({src: HOSTED_VIDEO_URL, aspectRatio: null})
  ])
  await act(async () => frameCapture.resolve({image: posterImage, aspectRatio: 1.7778}))
  const [posterUploadConfig] = commit.mock.calls[0]! as [UploadConfig]
  await act(async () => {
    posterUploadConfig.onCompleted({uploadUserAsset: {url: POSTER_URL}}, null)
  })
  expect(getFileRows(editor)).toEqual([
    expect.objectContaining({src: HOSTED_VIDEO_URL, aspectRatio: 1.7778, poster: POSTER_URL})
  ])
  expect(addToHistoryMetas).toEqual([false, false])
  canPlayType.mockRestore()
  editor.destroy()
})

test('on a page, a video that fails to upload never uploads its poster', async () => {
  const canPlayType = playMp4()
  captureVideoFrame.mockResolvedValueOnce({image: posterImage, aspectRatio: 0.5625})
  uploadUserFile.mockRejectedValueOnce(new Error('Upload limit reached'))
  const commit = jest.fn()
  const createUpload = jest.fn()
  const editor = makeEditor('Page', 'page:1', commit, {createUpload, finishUpload: jest.fn()})
  await act(async () => {
    await editor.storage.fileUpload.onUpload(makeVideo(1_000), editor, 'file')
  })
  expect(getFileRows(editor)).toEqual([])
  expect(commit).not.toHaveBeenCalled()
  canPlayType.mockRestore()
  editor.destroy()
})

test('on a page, a video deleted while it uploads never uploads its poster', async () => {
  const canPlayType = playMp4()
  captureVideoFrame.mockResolvedValueOnce({image: posterImage, aspectRatio: 0.5625})
  const videoUpload = deferred<string>()
  uploadUserFile.mockReturnValueOnce(videoUpload.promise)
  const commit = jest.fn()
  const createUpload = jest.fn()
  const editor = makeEditor('Page', 'page:1', commit, {createUpload, finishUpload: jest.fn()})
  await act(async () => {
    editor.storage.fileUpload.onUpload(makeVideo(1_000), editor, 'file')
  })
  await act(async () => {
    editor.commands.clearContent()
    videoUpload.resolve(HOSTED_VIDEO_URL)
  })
  expect(getFileRows(editor)).toEqual([])
  expect(commit).not.toHaveBeenCalled()
  canPlayType.mockRestore()
  editor.destroy()
})

test('on a page, a video whose frame can’t be captured uploads with no poster', async () => {
  const canPlayType = playMp4()
  const commit = jest.fn()
  const createUpload = jest.fn()
  const editor = makeEditor('Page', 'page:1', commit, {createUpload, finishUpload: jest.fn()})
  await act(async () => {
    editor.storage.fileUpload.onUpload(makeVideo(1_000), editor, 'file')
  })
  expect(captureVideoFrame).toHaveBeenCalledTimes(1)
  expect(commit).not.toHaveBeenCalled()
  expect(getFileRows(editor)).toEqual([
    expect.objectContaining({name: 'clip.mp4', aspectRatio: null, poster: null})
  ])
  expect(createUpload).toHaveBeenCalledTimes(1)
  canPlayType.mockRestore()
  editor.destroy()
})

test('in a support thread, a video gets no poster', async () => {
  const canPlayType = playMp4()
  const editor = makeEditor('Support', 'supportThread:abc')
  await act(async () => {
    editor.storage.fileUpload.onUpload(makeVideo(1_000), editor, 'file')
  })
  expect(commitMutation).toHaveBeenCalledTimes(1)
  expect(captureVideoFrame).not.toHaveBeenCalled()
  canPlayType.mockRestore()
  editor.destroy()
})

const startCanceledUpload = async (editor: Editor, file: File) => {
  let upload: Promise<void> | undefined
  await act(async () => {
    upload = editor.storage.fileUpload.onUpload(file, editor, 'file')
  })
  const [{src}] = getFileRows(editor) as [{src: string}]
  const progress = getUploadProgress(src)!
  return {
    src,
    progress,
    cancel: () =>
      act(async () => {
        progress.cancel()
        await upload
      })
  }
}

test('on a page, a canceled upload leaves with no error, and undo does not bring it back', async () => {
  uploadUserFile.mockImplementationOnce(
    (_directUpload, {signal}) =>
      new Promise((_resolve, reject) => {
        signal!.addEventListener('abort', () => reject(new UploadCanceledError()))
      })
  )
  const directUpload = {createUpload: jest.fn(), finishUpload: jest.fn()}
  const editor = makeEditor('Page', 'page:1', jest.fn(), directUpload)
  const {src, progress, cancel} = await startCanceledUpload(editor, makeVideo(1_000))
  expect(progress.phase).toBe('starting')
  editor.view.dispatch(closeHistory(editor.state.tr))
  await cancel()
  expect(getFileRows(editor)).toEqual([])
  expect(emit).not.toHaveBeenCalled()
  expect(getUploadProgress(src)).toBeUndefined()
  editor.commands.undo()
  expect(getFileRows(editor)).toEqual([])
  editor.destroy()
})

test('on a page, canceling an upload sent through GraphQL stops its request', async () => {
  const dispose = jest.fn()
  const commit = jest.fn(() => ({dispose}))
  const editor = makeEditor('Page', 'page:1', commit)
  const {progress, cancel} = await startCanceledUpload(editor, makeUntypedFile())
  expect(progress.phase).toBe('uploading')
  await cancel()
  expect(dispose).toHaveBeenCalledTimes(1)
  expect(getFileRows(editor)).toEqual([])
  expect(emit).not.toHaveBeenCalled()
  editor.destroy()
})

test('on a page, an error that arrives after a cancel is not shown', async () => {
  uploadUserFile.mockImplementationOnce(
    (_directUpload, {signal}) =>
      new Promise((_resolve, reject) => {
        signal!.addEventListener('abort', () =>
          reject(new Error('The upload failed (403). Please try again'))
        )
      })
  )
  const directUpload = {createUpload: jest.fn(), finishUpload: jest.fn()}
  const editor = makeEditor('Page', 'page:1', jest.fn(), directUpload)
  const {cancel} = await startCanceledUpload(editor, makeVideo(1_000))
  await cancel()
  expect(emit).not.toHaveBeenCalled()
  expect(getFileRows(editor)).toEqual([])
  editor.destroy()
})

test('on a page, canceling an upload keeps the editor focused where the file was, without scrolling', async () => {
  const commit = jest.fn(() => ({dispose: jest.fn()}))
  const element = document.createElement('div')
  document.body.appendChild(element)
  const editor = makeEditor('Page', 'page:1', commit)
  editor.mount(element)
  const {cancel} = await startCanceledUpload(editor, makeUntypedFile())
  const scrolledTransactions: boolean[] = []
  editor.on('transaction', ({transaction}) => {
    scrolledTransactions.push(transaction.scrolledIntoView)
  })
  await cancel()
  expect(document.activeElement).toBe(editor.view.dom)
  expect(scrolledTransactions.length).toBeGreaterThan(1)
  expect(scrolledTransactions).not.toContain(true)
  editor.destroy()
  element.remove()
})

const uploadUntilAborted = () =>
  uploadUserFile.mockImplementation(
    (_directUpload, {signal}) =>
      new Promise((_resolve, reject) => {
        signal!.addEventListener('abort', () => reject(new UploadCanceledError()))
      })
  )

test('on a page, canceling the first of two uploads puts a text caret nearby, not a selection on the next file', async () => {
  uploadUntilAborted()
  const directUpload = {createUpload: jest.fn(), finishUpload: jest.fn()}
  const editor = makeEditor('Page', 'page:1', jest.fn(), directUpload)
  editor.commands.setContent('<p>Intro</p>')
  for (const size of [1_000, 2_000]) {
    await act(async () => {
      const endPos = editor.state.doc.content.size
      editor.storage.fileUpload.onUpload(makeVideo(size), editor, 'file', endPos)
    })
  }
  const [firstUpload, secondUpload] = getFileRows(editor) as [{src: string}, {src: string}]
  await act(async () => getUploadProgress(firstUpload.src)!.cancel())
  expect(getFileRows(editor)).toEqual([expect.objectContaining({src: secondUpload.src})])
  expect(editor.state.selection).toBeInstanceOf(TextSelection)
  await act(async () => getUploadProgress(secondUpload.src)!.cancel())
  uploadUserFile.mockImplementation(jest.requireActual('../uploadUserFile').uploadUserFile)
  editor.destroy()
})

test('outside a page, an upload gets no progress entry or cancel', async () => {
  const commit = jest.fn(() => ({dispose: jest.fn()}))
  const editor = makeEditor('Team', 'team:1', commit)
  await act(async () => {
    editor.storage.fileUpload.onUpload(makeUntypedFile(), editor, 'file')
  })
  const [{src}] = getFileRows(editor) as [{src: string}]
  expect(getUploadProgress(src)).toBeUndefined()
  editor.destroy()
})

const trackObjectUrls = () => {
  let objectUrlCount = 0
  const createObjectURL = jest
    .spyOn(URL, 'createObjectURL')
    .mockImplementation(() => `blob:https://parabol.test/object-${++objectUrlCount}`)
  const revokeObjectURL = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  return {createObjectURL, revokeObjectURL}
}

test('on a page, a finished video shows its local frame as its poster from the moment it is swapped in', async () => {
  const canPlayType = playMp4()
  const {revokeObjectURL, createObjectURL} = trackObjectUrls()
  captureVideoFrame.mockResolvedValueOnce({image: posterImage, aspectRatio: 0.5625})
  const videoUpload = deferred<string>()
  uploadUserFile.mockReturnValueOnce(videoUpload.promise)
  const commit = jest.fn()
  const editor = makeEditor('Page', 'page:1', commit, {
    createUpload: jest.fn(),
    finishUpload: jest.fn()
  })
  const postersAtSwap: (string | undefined)[] = []
  editor.on('transaction', ({transaction}) => {
    if (transaction.doc.firstChild?.attrs.src === HOSTED_VIDEO_URL) {
      postersAtSwap.push(getLocalPoster(HOSTED_VIDEO_URL))
    }
  })
  await act(async () => {
    editor.storage.fileUpload.onUpload(makeVideo(1_000), editor, 'file')
  })
  await act(async () => videoUpload.resolve(HOSTED_VIDEO_URL))
  const frameUrl = 'blob:https://parabol.test/object-2'
  expect(postersAtSwap[0]).toBe(frameUrl)
  expect(revokeObjectURL).not.toHaveBeenCalledWith(frameUrl)
  const [posterUploadConfig] = commit.mock.calls[0]! as [UploadConfig]
  await act(async () => {
    posterUploadConfig.onCompleted({uploadUserAsset: {url: POSTER_URL}}, null)
  })
  expect(getLocalPoster(HOSTED_VIDEO_URL)).toBeUndefined()
  expect(revokeObjectURL).toHaveBeenCalledWith(frameUrl)
  createObjectURL.mockRestore()
  revokeObjectURL.mockRestore()
  canPlayType.mockRestore()
  editor.destroy()
})

test('on a page, a video deleted before its upload lands frees its local frame', async () => {
  const canPlayType = playMp4()
  const {revokeObjectURL, createObjectURL} = trackObjectUrls()
  captureVideoFrame.mockResolvedValueOnce({image: posterImage, aspectRatio: 0.5625})
  const videoUpload = deferred<string>()
  uploadUserFile.mockReturnValueOnce(videoUpload.promise)
  const editor = makeEditor('Page', 'page:1', jest.fn(), {
    createUpload: jest.fn(),
    finishUpload: jest.fn()
  })
  await act(async () => {
    editor.storage.fileUpload.onUpload(makeVideo(1_000), editor, 'file')
  })
  await act(async () => {
    editor.commands.clearContent()
    videoUpload.resolve(HOSTED_VIDEO_URL)
  })
  expect(getLocalPoster(HOSTED_VIDEO_URL)).toBeUndefined()
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:https://parabol.test/object-2')
  createObjectURL.mockRestore()
  revokeObjectURL.mockRestore()
  canPlayType.mockRestore()
  editor.destroy()
})

test('on a page, undo after an upload finishes removes the dropped file instead of bringing back its upload', async () => {
  const videoUpload = deferred<string>()
  uploadUserFile.mockReturnValueOnce(videoUpload.promise)
  const editor = makeEditor('Page', 'page:1', jest.fn(), {
    createUpload: jest.fn(),
    finishUpload: jest.fn()
  })
  editor.commands.setContent('<p>Intro</p>')
  editor.view.dispatch(closeHistory(editor.state.tr))
  await act(async () => {
    editor.storage.fileUpload.onUpload(makeVideo(1_000), editor, 'file', 7)
  })
  editor.view.dispatch(closeHistory(editor.state.tr))
  await act(async () => videoUpload.resolve(HOSTED_VIDEO_URL))
  expect(getFileRows(editor)).toEqual([expect.objectContaining({src: HOSTED_VIDEO_URL})])
  editor.view.dispatch(closeHistory(editor.state.tr))
  editor.commands.undo()
  expect(getFileRows(editor)).toEqual([])
  expect(editor.getText()).toBe('Intro')
  editor.destroy()
})
