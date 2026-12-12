import type {Editor} from '@tiptap/core'
import {useEditorState} from '@tiptap/react'
import {getEmbedPhase} from '../../tiptap/extensions/fileBlock/useEmbedNewUserAsset'
import type {ComposerAttachmentState} from './getSupportAttachmentHint'

const ATTACHMENT_NODE_TYPES = new Set(['imageBlock', 'fileBlock'])

const getComposerAttachmentState = (editor: Editor | null): ComposerAttachmentState => {
  const attachmentState = {
    uploadingImageCount: 0,
    uploadingFileCount: 0,
    copyingImageCount: 0,
    attachmentCount: 0
  }
  const fileUpload = editor?.extensionStorage.fileUpload
  if (!editor || !fileUpload) return attachmentState
  const {scopeKey, assetScope} = fileUpload
  editor.state.doc.descendants((node) => {
    const nodeType = node.type.name
    if (!ATTACHMENT_NODE_TYPES.has(nodeType)) return true
    attachmentState.attachmentCount++
    const embedPhase = getEmbedPhase(String(node.attrs.src ?? ''), scopeKey, assetScope)
    const isImage = nodeType === 'imageBlock'
    if (embedPhase === 'uploading') {
      if (isImage) attachmentState.uploadingImageCount++
      else attachmentState.uploadingFileCount++
    } else if (embedPhase === 'adding' && isImage) {
      attachmentState.copyingImageCount++
    }
    return false
  })
  return attachmentState
}

const useComposerAttachmentState = (editor: Editor | null) =>
  useEditorState({editor, selector: ({editor}) => getComposerAttachmentState(editor)}) ??
  getComposerAttachmentState(null)

export default useComposerAttachmentState
