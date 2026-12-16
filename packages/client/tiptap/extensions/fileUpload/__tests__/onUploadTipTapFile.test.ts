import '../../__tests__/installHappyDom'
import {Editor} from '@tiptap/core'
import {Document} from '@tiptap/extension-document'
import {Paragraph} from '@tiptap/extension-paragraph'
import {Text} from '@tiptap/extension-text'
import {act} from 'react'
import {commitMutation as commitMutationReal} from 'react-relay'
import type {AssetScopeEnum} from '../../../../__generated__/useUploadUserAssetMutation.graphql'
import type Atmosphere from '../../../../Atmosphere'
import {FileBlockBase} from '../../../../shared/tiptap/extensions/FileBlockBase'
import {happyWindow} from '../../__tests__/installHappyDom'
import {captureVideoFrame as captureVideoFrameReal, type VideoFrame} from '../captureVideoFrame'
import {FileUpload} from '../FileUpload'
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
