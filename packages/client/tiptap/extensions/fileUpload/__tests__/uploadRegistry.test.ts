import '../../__tests__/installHappyDom'
import {Editor} from '@tiptap/core'
import {Document} from '@tiptap/extension-document'
import {Paragraph} from '@tiptap/extension-paragraph'
import {Text} from '@tiptap/extension-text'
import {act, createElement, useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {commitMutation as commitMutationReal} from 'react-relay'
import type Atmosphere from '../../../../Atmosphere'
import {ImageBlockBase} from '../../imageBlock/ImageBlockBase'
import {FileUpload} from '../FileUpload'
import {onUploadTipTapFile} from '../onUploadTipTapFile'
import {
  forgetUpload,
  forgetUploadBySrc,
  getUpload,
  holdUploads,
  releaseUploads,
  retryUpload,
  startUpload,
  subscribeToUploads
} from '../uploadRegistry'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  commitMutation: jest.fn(() => ({dispose: () => {}}))
}))

const commitMutation = jest.mocked(commitMutationReal)
const emit = jest.fn()
const atmosphere = {eventEmitter: {emit}} as unknown as Atmosphere
const scopeKey = 'supportThread:abc'
const hostedUrl = 'https://localhost:3000/assets/Support/abc/assets/x.avif'

type CommitConfig = {
  variables: unknown
  uploadables?: {file: File}
  onCompleted?: (response: unknown, errors: unknown) => void
  onError?: (error: Error) => void
}
const getCommitConfig = (callIndex = 0) =>
  commitMutation.mock.calls[callIndex]![1] as unknown as CommitConfig
const completeWith = (url: string, callIndex = 0) =>
  getCommitConfig(callIndex).onCompleted?.({uploadUserAsset: {url}}, null)
const failWith = (message: string, callIndex = 0) =>
  getCommitConfig(callIndex).onCompleted?.(null, [{message}])

const makeFile = () => new File(['abc'], 'photo.png', {type: 'image/png'})

let uploadCount = 0
const nextLocalSrc = () => `blob:https://localhost:3000/${++uploadCount}`

beforeEach(() => {
  commitMutation.mockClear()
  emit.mockClear()
})

test('an upload finishes even after the component that started it unmounts', async () => {
  const localSrc = nextLocalSrc()
  const file = makeFile()
  let upload: Promise<unknown> | undefined
  const Starter = () => {
    useEffect(() => {
      upload = startUpload(atmosphere, {
        localSrc,
        file,
        targetType: 'image',
        assetScope: 'Support',
        scopeKey
      })
    }, [])
    return null
  }
  const root = createRoot(document.createElement('div'))
  await act(async () => root.render(createElement(Starter)))
  await act(async () => root.unmount())

  expect(getUpload(localSrc)?.status).toBe('uploading')
  expect(getCommitConfig().variables).toMatchObject({scope: 'Support', scopeKey})
  expect(getCommitConfig().uploadables?.file).toBe(file)
  completeWith(hostedUrl)

  await expect(upload).resolves.toMatchObject({status: 'done', hostedUrl, errorMessage: null})
  expect(getUpload(localSrc)).toMatchObject({status: 'done', hostedUrl})
})

test('a refused upload records the server message', async () => {
  const localSrc = nextLocalSrc()
  const upload = startUpload(atmosphere, {
    localSrc,
    file: makeFile(),
    targetType: 'image',
    assetScope: 'Support',
    scopeKey
  })
  failWith('Support thread not found')

  await expect(upload).resolves.toMatchObject({
    status: 'failed',
    hostedUrl: null,
    errorMessage: 'Support thread not found'
  })
})

test('a network error records its message', async () => {
  const localSrc = nextLocalSrc()
  const upload = startUpload(atmosphere, {
    localSrc,
    file: makeFile(),
    targetType: 'file',
    assetScope: 'Support',
    scopeKey
  })
  getCommitConfig().onError?.(new Error('Failed to fetch'))

  await expect(upload).resolves.toMatchObject({status: 'failed', errorMessage: 'Failed to fetch'})
})

test('a retry sends the same file again', async () => {
  const localSrc = nextLocalSrc()
  const file = makeFile()
  const upload = startUpload(atmosphere, {
    localSrc,
    file,
    targetType: 'image',
    assetScope: 'Support',
    scopeKey
  })
  failWith('Upload failed')
  await upload

  const retry = retryUpload(atmosphere, localSrc)
  expect(getUpload(localSrc)?.status).toBe('uploading')
  expect(commitMutation).toHaveBeenCalledTimes(2)
  expect(getCommitConfig(1).uploadables?.file).toBe(file)
  expect(getCommitConfig(1).variables).toMatchObject({scope: 'Support', scopeKey})
  completeWith(hostedUrl, 1)

  await expect(retry).resolves.toMatchObject({status: 'done', hostedUrl, errorMessage: null})
})

test('listeners hear each change until they unsubscribe', async () => {
  const listener = jest.fn()
  const unsubscribe = subscribeToUploads(listener)
  const localSrc = nextLocalSrc()
  const upload = startUpload(atmosphere, {
    localSrc,
    file: makeFile(),
    targetType: 'image',
    assetScope: 'Support',
    scopeKey
  })
  expect(listener).toHaveBeenCalledTimes(1)
  completeWith(hostedUrl)
  await upload
  expect(listener).toHaveBeenCalledTimes(2)
  forgetUpload(localSrc)
  expect(listener).toHaveBeenCalledTimes(3)
  expect(getUpload(localSrc)).toBeUndefined()

  unsubscribe()
  startUpload(atmosphere, {
    localSrc: nextLocalSrc(),
    file: makeFile(),
    targetType: 'image',
    assetScope: 'Support',
    scopeKey
  })
  expect(listener).toHaveBeenCalledTimes(3)
})

test('an image over the limit is refused with a plain message', async () => {
  const bigImage = new File([new Uint8Array(8_000_001)], 'big.png', {type: 'image/png'})
  await onUploadTipTapFile(atmosphere, 'team')(bigImage, {} as unknown as Editor, 'image')

  expect(commitMutation).not.toHaveBeenCalled()
  expect(emit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({message: 'That image is over 8 MB. Try a smaller one.'})
  )
})

test('a held upload is kept when another box removes the same hosted image', async () => {
  const localSrc = nextLocalSrc()
  const upload = startUpload(atmosphere, {
    localSrc,
    file: makeFile(),
    targetType: 'image',
    assetScope: 'Support',
    scopeKey
  })
  holdUploads([localSrc])
  completeWith(hostedUrl)
  await upload
  forgetUploadBySrc(hostedUrl)
  forgetUploadBySrc(localSrc)
  expect(getUpload(localSrc)?.status).toBe('done')
  forgetUpload(localSrc)
  expect(getUpload(localSrc)).toBeUndefined()
})

test('an upload held by two messages is kept until both release it', async () => {
  const localSrc = nextLocalSrc()
  const upload = startUpload(atmosphere, {
    localSrc,
    file: makeFile(),
    targetType: 'image',
    assetScope: 'Support',
    scopeKey
  })
  holdUploads([localSrc])
  holdUploads([localSrc])
  completeWith(hostedUrl)
  await upload
  releaseUploads([localSrc])
  expect(getUpload(localSrc)?.status).toBe('done')
  releaseUploads([localSrc])
  expect(getUpload(localSrc)).toBeUndefined()
})

describe('a comment editor', () => {
  const makeEditor = () =>
    new Editor({
      extensions: [
        Document,
        Paragraph,
        Text,
        ImageBlockBase.extend({
          addCommands() {
            return {
              setImageBlock:
                ({src}) =>
                ({commands}) =>
                  commands.insertContent({type: 'imageBlock', attrs: {src}})
            }
          }
        }),
        FileUpload.configure({atmosphere, assetScope: 'Support', scopeKey, highestTier: 'starter'})
      ]
    })
  const getImageSrcs = (editor: Editor) => {
    const imageSrcs: string[] = []
    editor.state.doc.descendants((node) => {
      if (node.type.name === 'imageBlock') imageSrcs.push(node.attrs.src)
    })
    return imageSrcs
  }

  test('swaps in the hosted link once the upload finishes', async () => {
    const editor = makeEditor()
    const upload = editor.storage.fileUpload.onUpload(makeFile(), editor, 'image')
    await act(async () => {})
    const [localSrc] = getImageSrcs(editor)
    expect(localSrc).toMatch(/^blob:/)
    expect(getUpload(localSrc!)?.status).toBe('uploading')

    completeWith(hostedUrl)
    await upload

    expect(getImageSrcs(editor)).toEqual([hostedUrl])
    editor.destroy()
  })

  test('forgets the upload once its hosted link is in the box', async () => {
    const editor = makeEditor()
    const upload = editor.storage.fileUpload.onUpload(makeFile(), editor, 'image')
    await act(async () => {})
    const [localSrc] = getImageSrcs(editor)
    completeWith(hostedUrl)
    await upload

    expect(getUpload(localSrc!)).toBeUndefined()
    editor.destroy()
  })

  test('keeps a held upload when its hosted link lands in the box', async () => {
    const editor = makeEditor()
    const upload = editor.storage.fileUpload.onUpload(makeFile(), editor, 'image')
    await act(async () => {})
    const [localSrc] = getImageSrcs(editor)
    holdUploads([localSrc!])
    completeWith(hostedUrl)
    await upload

    expect(getImageSrcs(editor)).toEqual([hostedUrl])
    expect(getUpload(localSrc!)).toMatchObject({status: 'done', hostedUrl})
    releaseUploads([localSrc!])
    expect(getUpload(localSrc!)).toBeUndefined()
    editor.destroy()
  })

  test('keeps a finished upload whose image already left the box, for the message that took it', async () => {
    const editor = makeEditor()
    const upload = editor.storage.fileUpload.onUpload(makeFile(), editor, 'image')
    await act(async () => {})
    const [localSrc] = getImageSrcs(editor)
    editor.commands.clearContent()
    completeWith(hostedUrl)
    await upload

    expect(getUpload(localSrc!)).toMatchObject({status: 'done', hostedUrl})
    editor.destroy()
  })

  test('drops the image and says why when the upload fails', async () => {
    const editor = makeEditor()
    const upload = editor.storage.fileUpload.onUpload(makeFile(), editor, 'image')
    await act(async () => {})
    failWith('Support thread not found')
    await upload

    expect(getImageSrcs(editor)).toEqual([])
    expect(emit).toHaveBeenCalledWith(
      'addSnackbar',
      expect.objectContaining({message: 'Support thread not found'})
    )
    editor.destroy()
  })

  test('forgets a failed upload once its image leaves the box, unless a message holds it', async () => {
    const editor = makeEditor()
    const upload = editor.storage.fileUpload.onUpload(makeFile(), editor, 'image')
    await act(async () => {})
    const [localSrc] = getImageSrcs(editor)
    failWith('Support thread not found')
    await upload
    expect(getUpload(localSrc!)).toBeUndefined()

    const heldUpload = editor.storage.fileUpload.onUpload(makeFile(), editor, 'image')
    await act(async () => {})
    const [heldLocalSrc] = getImageSrcs(editor)
    holdUploads([heldLocalSrc!])
    failWith('Support thread not found', 1)
    await heldUpload
    expect(getImageSrcs(editor)).toEqual([])
    expect(getUpload(heldLocalSrc!)).toMatchObject({status: 'failed'})
    releaseUploads([heldLocalSrc!])
    editor.destroy()
  })

  test('only records a failure for an image that was already sent', async () => {
    const editor = makeEditor()
    const upload = editor.storage.fileUpload.onUpload(makeFile(), editor, 'image')
    await act(async () => {})
    const [localSrc] = getImageSrcs(editor)
    editor.commands.clearContent()
    failWith('Support thread not found')
    await upload

    expect(getUpload(localSrc!)).toMatchObject({status: 'failed'})
    expect(emit).not.toHaveBeenCalled()
    editor.destroy()
  })
})
