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
import {FileUpload} from '../FileUpload'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  commitMutation: jest.fn(() => ({dispose: () => {}}))
}))

const commitMutation = jest.mocked(commitMutationReal)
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
