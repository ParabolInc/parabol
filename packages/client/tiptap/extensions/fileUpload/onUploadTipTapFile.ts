import type {Editor} from '@tiptap/core'
import type {TierEnum} from '../../../__generated__/useTipTapPageEditor_viewer.graphql'
import type Atmosphere from '../../../Atmosphere'
import type {useUploadUserAsset} from '../../../mutations/useUploadUserAsset'
import type {FileUploadTargetType} from '../../../shared/tiptap/extensions/FileUploadBase'
import {checkFileMimeType} from '../../../shared/utils/checkFileMimeType'
import {MAX_FILE_SIZE_FREE, MAX_FILE_SIZE_PAID, MAX_IMAGE_SIZE} from '../../../utils/constants'
import jpgWithoutEXIF from '../../../utils/jpgWithoutEXIF'
import getMutationError from '../../../utils/relay/getMutationError'
import {forgetUploadBySrc, startUpload} from './uploadRegistry'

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
  editor.view.dispatch(tr)
  return true
}

const snackUploadError = (atmosphere: Atmosphere, message: string) => {
  atmosphere.eventEmitter.emit('addSnackbar', {
    key: 'errorUploadUserAsset',
    message,
    autoDismiss: 5
  })
}

export const onUploadTipTapFile =
  (
    atmosphere: Atmosphere,
    highestTier: TierEnum | null | undefined,
    commit?: ReturnType<typeof useUploadUserAsset>[0]
  ) =>
  async (file: File, editor: Editor, targetType: FileUploadTargetType, pos?: number) => {
    if (!highestTier) return
    const isFree = highestTier === 'starter'
    const sizeLimit =
      targetType === 'image' ? MAX_IMAGE_SIZE : isFree ? MAX_FILE_SIZE_FREE : MAX_FILE_SIZE_PAID
    if (file.size > sizeLimit) {
      const fileMessage = isFree
        ? `Please upgrade for larger file uploads.`
        : `Please reach out if you need to store files larger than ${MAX_FILE_SIZE_PAID / 1_000_000}MB.`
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
    const bytes = await file.bytes()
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
    return new Promise<void>((resolve) => {
      const failUpload = (message: string) => {
        snackUploadError(atmosphere, message)
        removeUploadNode(editor, nodeType, localSrc)
        resolve()
      }
      commit({
        variables: {scope: assetScope, scopeKey},
        uploadables: {file: file},
        onError: (error) => failUpload(getMutationError(error).message),
        onCompleted: (res, errors) => {
          const message = errors?.[0]?.message
          if (message) {
            failUpload(message)
            return
          }
          setHostedSrc(editor, nodeType, localSrc, res.uploadUserAsset.url)
          resolve()
        }
      })
    })
  }
