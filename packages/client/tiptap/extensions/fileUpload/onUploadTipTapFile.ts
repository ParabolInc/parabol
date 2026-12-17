import type {Editor} from '@tiptap/core'
import {Selection} from '@tiptap/pm/state'
import type {TierEnum} from '../../../__generated__/useTipTapPageEditor_viewer.graphql'
import type Atmosphere from '../../../Atmosphere'
import type {useUploadUserAsset} from '../../../mutations/useUploadUserAsset'
import {
  MAX_DIRECT_UPLOAD_SIZE_FREE,
  MAX_DIRECT_UPLOAD_SIZE_PAID
} from '../../../shared/directUploadLimits'
import type {FileUploadTargetType} from '../../../shared/tiptap/extensions/FileUploadBase'
import {checkFileMimeType, SNIFFED_BYTE_COUNT} from '../../../shared/utils/checkFileMimeType'
import {MAX_FILE_SIZE_FREE, MAX_FILE_SIZE_PAID, MAX_IMAGE_SIZE} from '../../../utils/constants'
import jpgWithoutEXIF from '../../../utils/jpgWithoutEXIF'
import getMutationError from '../../../utils/relay/getMutationError'
import {isPlayableVideoType} from '../fileBlock/isPlayableVideoType'
import {addVideoPoster} from './addVideoPoster'
import {captureVideoFrame} from './captureVideoFrame'
import {setVideoAttrs} from './setVideoAttrs'
import {UploadCanceledError} from './UploadCanceledError'
import {
  forgetUploadProgress,
  handOffUploadFrame,
  releaseLocalPoster,
  setUploadFrame,
  startUploadProgress,
  updateUploadProgress
} from './uploadProgressStore'
import {forgetUploadBySrc, startUpload} from './uploadRegistry'
import {canUploadDirectly, type DirectUploadMutations, uploadUserFile} from './uploadUserFile'

export const fileUploadSettledMeta = 'fileUploadSettled'

const findUploadPos = (editor: Editor, nodeType: string, localSrc: string) => {
  if (editor.isDestroyed) return null
  let uploadPos: number | null = null
  editor.state.doc.descendants((node, pos) => {
    if (uploadPos !== null) return false
    if (node.type.name === nodeType && node.attrs.src === localSrc) {
      uploadPos = pos
      return false
    }
    return true
  })
  return uploadPos
}

const setHostedSrc = (editor: Editor, nodeType: string, localSrc: string, hostedUrl: string) => {
  const pos = findUploadPos(editor, nodeType, localSrc)
  if (pos === null) return false
  const tr = editor.state.tr
    .setNodeAttribute(pos, 'src', hostedUrl)
    .setMeta(fileUploadSettledMeta, true)
    .setMeta('addToHistory', false)
  editor.view.dispatch(tr)
  return true
}

const removeUploadNode = (editor: Editor, nodeType: string, localSrc: string) => {
  const pos = findUploadPos(editor, nodeType, localSrc)
  if (pos === null) return false
  const node = editor.state.doc.nodeAt(pos)!
  const tr = editor.state.tr
    .deleteRange(pos, pos + node.nodeSize)
    .setMeta(fileUploadSettledMeta, true)
    .setMeta('addToHistory', false)
  editor.view.dispatch(tr)
  return true
}

const focusNear = (editor: Editor, pos: number) => {
  const {doc, tr} = editor.state
  const $pos = doc.resolve(Math.min(pos, doc.content.size))
  const selection =
    Selection.findFrom($pos, -1, true) ?? Selection.findFrom($pos, 1, true) ?? Selection.near($pos)
  editor.view.dispatch(tr.setSelection(selection).setMeta('addToHistory', false))
  editor.view.focus()
}

const snackUploadError = (atmosphere: Atmosphere, message: string) => {
  atmosphere.eventEmitter.emit('addSnackbar', {
    key: 'errorUploadUserAsset',
    message,
    autoDismiss: 5
  })
}

const getGraphQLSizeLimit = (isFree: boolean) => (isFree ? MAX_FILE_SIZE_FREE : MAX_FILE_SIZE_PAID)

const getSizeLimit = (targetType: FileUploadTargetType, isFree: boolean, isDirect: boolean) => {
  if (targetType === 'image') return MAX_IMAGE_SIZE
  if (isDirect) return isFree ? MAX_DIRECT_UPLOAD_SIZE_FREE : MAX_DIRECT_UPLOAD_SIZE_PAID
  return getGraphQLSizeLimit(isFree)
}

export const onUploadTipTapFile =
  (
    atmosphere: Atmosphere,
    highestTier: TierEnum | null | undefined,
    commit?: ReturnType<typeof useUploadUserAsset>[0],
    directUpload?: DirectUploadMutations
  ) =>
  async (file: File, editor: Editor, targetType: FileUploadTargetType, pos?: number) => {
    if (!highestTier) return
    const isFree = highestTier === 'starter'
    const directUploadMutations =
      commit && canUploadDirectly(file, targetType) ? directUpload : undefined
    const sizeLimit = getSizeLimit(targetType, isFree, !!directUploadMutations)
    if (file.size > sizeLimit) {
      const fileMessage = isFree
        ? `Please upgrade for larger file uploads.`
        : `Please reach out if you need to store files larger than ${sizeLimit / 1_000_000}MB.`
      const message =
        targetType === 'image'
          ? `That image is over ${MAX_IMAGE_SIZE / 1_000_000} MB. Try a smaller one.`
          : `The file is too large. ${fileMessage}`
      atmosphere.eventEmitter.emit('addSnackbar', {
        key: 'fileTooBIG',
        message,
        autoDismiss: 5
      })
      return
    }
    if (file.type === 'image/jpeg') {
      file = (await jpgWithoutEXIF(file)) as File
    }
    const bytes = directUploadMutations
      ? await file.slice(0, SNIFFED_BYTE_COUNT).bytes()
      : await file.bytes()
    const {scopeKey, assetScope} = editor.extensionStorage.fileUpload
    const acceptsUntypedFiles =
      assetScope === 'Support' || assetScope === 'SupportNote' || assetScope === 'User'
    const hasUnknownType =
      file.type === '' || (acceptsUntypedFiles && file.type === 'application/octet-stream')
    if (!hasUnknownType) {
      const mimeError = checkFileMimeType(bytes, file.type)
      if (mimeError) {
        atmosphere.eventEmitter.emit('addSnackbar', {
          key: 'fileNotImage',
          message: mimeError,
          autoDismiss: 5
        })
        return
      }
    }
    const fileType = file.type ?? ''
    const nodeType = targetType === 'file' ? 'fileBlock' : 'imageBlock'
    const localSrc = URL.createObjectURL(file)
    if (targetType === 'file') {
      editor.commands.setFileBlock({src: localSrc, name: file.name, size: file.size, fileType, pos})
    } else if (targetType === 'image') {
      editor.commands.setImageBlock({src: localSrc, pos})
    } else {
      console.error('Unknown target type', targetType)
    }
    if (!commit) {
      const upload = await startUpload(atmosphere, {
        localSrc,
        file,
        targetType,
        assetScope,
        scopeKey
      })
      if (upload.status === 'done' && upload.hostedUrl) {
        if (setHostedSrc(editor, nodeType, localSrc, upload.hostedUrl)) forgetUploadBySrc(localSrc)
      } else if (
        upload.status === 'failed' &&
        editor.isEditable &&
        removeUploadNode(editor, nodeType, localSrc)
      ) {
        forgetUploadBySrc(localSrc)
        snackUploadError(atmosphere, upload.errorMessage ?? 'Upload failed')
      }
      return
    }
    const uploadWithGraphQL = (uploadedFile: File, signal?: AbortSignal) =>
      new Promise<string>((resolve, reject) => {
        if (signal?.aborted) {
          reject(new UploadCanceledError())
          return
        }
        const cancelRequest = () => {
          request.dispose()
          reject(new UploadCanceledError())
        }
        const settle = () => signal?.removeEventListener('abort', cancelRequest)
        const request = commit({
          variables: {scope: assetScope, scopeKey},
          uploadables: {file: uploadedFile},
          onError: (error) => {
            settle()
            reject(new Error(getMutationError(error).message))
          },
          onCompleted: (res, errors) => {
            settle()
            const message = errors?.[0]?.message
            if (message) reject(new Error(message))
            else resolve(res.uploadUserAsset.url)
          }
        })
        signal?.addEventListener('abort', cancelRequest, {once: true})
      })
    const uploadAbort = new AbortController()
    const {signal} = uploadAbort
    if (assetScope === 'Page' && targetType === 'file') {
      startUploadProgress(localSrc, {
        phase: directUploadMutations ? 'starting' : 'uploading',
        total: file.size,
        cancel: () => {
          uploadAbort.abort()
          const pos = findUploadPos(editor, nodeType, localSrc)
          forgetUploadProgress(localSrc)
          if (pos !== null && removeUploadNode(editor, nodeType, localSrc)) {
            focusNear(editor, pos)
          }
        }
      })
    }
    const frameCapture =
      assetScope === 'Page' && targetType === 'file' && isPlayableVideoType(fileType)
        ? captureVideoFrame(file)
        : null
    let hostedUrl: string | null = null
    frameCapture?.then((frame) => {
      if (!frame) return
      const videoSrcs = hostedUrl ? [localSrc, hostedUrl] : [localSrc]
      setVideoAttrs(editor, videoSrcs, {aspectRatio: frame.aspectRatio})
      setUploadFrame(localSrc, frame.image)
    })
    try {
      const uploadedUrl = directUploadMutations
        ? await uploadUserFile(
            directUploadMutations,
            {
              file,
              pageId: scopeKey,
              graphQLSizeLimit: getGraphQLSizeLimit(isFree),
              signal,
              onProgress: (update) => updateUploadProgress(localSrc, update)
            },
            () => uploadWithGraphQL(file, signal)
          )
        : await uploadWithGraphQL(file, signal)
      hostedUrl = uploadedUrl
      handOffUploadFrame(localSrc, uploadedUrl)
      const isHosted = setHostedSrc(editor, nodeType, localSrc, uploadedUrl)
      if (isHosted && frameCapture) {
        addVideoPoster(editor, frameCapture, uploadedUrl, uploadWithGraphQL).finally(() =>
          releaseLocalPoster(uploadedUrl)
        )
      } else {
        releaseLocalPoster(uploadedUrl)
      }
    } catch (error) {
      if (!signal.aborted && !(error instanceof UploadCanceledError)) {
        snackUploadError(atmosphere, error instanceof Error ? error.message : 'Upload failed')
      }
      removeUploadNode(editor, nodeType, localSrc)
    } finally {
      forgetUploadProgress(localSrc)
    }
  }
