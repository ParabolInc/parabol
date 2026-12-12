import type {Editor} from '@tiptap/core'
import {useEditorState} from '@tiptap/react'
import {useEffect, useReducer} from 'react'
import ATTACHMENT_NODE_TYPES from '../../tiptap/extensions/attachments/ATTACHMENT_NODE_TYPES'
import {getEmbedStatus, subscribe} from '../../tiptap/extensions/fileBlock/embedManager'
import {getEmbedPhase} from '../../tiptap/extensions/fileBlock/useEmbedNewUserAsset'
import type {ComposerAttachmentState} from './getSupportAttachmentHint'

const getComposerAttachmentState = (editor: Editor | null): ComposerAttachmentState => {
  const attachmentState = {
    uploadingImageCount: 0,
    uploadingFileCount: 0,
    copyingImageCount: 0,
    failedCopyCount: 0,
    attachmentCount: 0
  }
  const fileUpload = editor?.extensionStorage.fileUpload
  if (!editor || !fileUpload) return attachmentState
  const {scopeKey, assetScope} = fileUpload
  editor.state.doc.descendants((node) => {
    const nodeType = node.type.name
    if (!ATTACHMENT_NODE_TYPES.has(nodeType)) return true
    attachmentState.attachmentCount++
    const src = String(node.attrs.src ?? '')
    const embedPhase = getEmbedPhase(src, scopeKey, assetScope)
    const isImage = nodeType === 'imageBlock'
    if (embedPhase === 'uploading') {
      if (isImage) attachmentState.uploadingImageCount++
      else attachmentState.uploadingFileCount++
    } else if (embedPhase === 'adding' && isImage) {
      if (getEmbedStatus(src) === 'error') attachmentState.failedCopyCount++
      else attachmentState.copyingImageCount++
    }
    return false
  })
  return attachmentState
}

const useComposerAttachmentState = (editor: Editor | null) => {
  useEditorState({editor, selector: ({editor}) => editor?.state.doc, equalityFn: Object.is})
  const [, rerender] = useReducer((renderCount: number) => renderCount + 1, 0)
  useEffect(() => subscribe(rerender), [])
  return getComposerAttachmentState(editor)
}

export default useComposerAttachmentState
