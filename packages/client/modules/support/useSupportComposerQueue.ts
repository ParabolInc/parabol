import type {Editor} from '@tiptap/core'
import {useEffect} from 'react'
import useAtmosphere from '../../hooks/useAtmosphere'
import useEventCallback from '../../hooks/useEventCallback'
import getLocalAttachmentSrcs from './getLocalAttachmentSrcs'
import getSupportAssetScope from './getSupportAssetScope'
import {
  enqueueSupportMessage,
  getPendingMessages,
  type PendingSupportAuthor,
  type PendingSupportMessage,
  registerSupportDraftBox
} from './supportSendQueue'

export interface SupportSendTarget {
  threadId: string
  isInternal: boolean
}

export interface SupportComposerQueueOptions extends SupportSendTarget {
  author: PendingSupportAuthor
  canWriteNotes?: boolean
  onQueued: () => void
  onDraftRestored?: (message: PendingSupportMessage) => void
}

const useSupportComposerQueue = (
  editor: Editor | null,
  sendQueue: SupportComposerQueueOptions | undefined
) => {
  const atmosphere = useAtmosphere()
  const threadId = sendQueue?.threadId
  const canWriteNotes = !!sendQueue?.canWriteNotes
  const canTakeDraft = () => !!editor && !editor.isDestroyed && editor.isEditable && editor.isEmpty
  const restoreDraft = useEventCallback((message: PendingSupportMessage) => {
    if (!editor || !canTakeDraft()) return false
    sendQueue?.onDraftRestored?.(message)
    const fileUpload = editor.storage.fileUpload
    if (fileUpload) fileUpload.assetScope = getSupportAssetScope(message.isInternal)
    editor.commands.setContent(message.contentJSON)
    return true
  })
  useEffect(() => {
    if (!editor || !threadId) return
    return registerSupportDraftBox(threadId, {
      canTakeDraft,
      canWriteNotes,
      restore: restoreDraft,
      focus: () => editor.commands.focus()
    })
  }, [editor, threadId, canWriteNotes])
  return (composerEditor: Editor, sendTarget: SupportSendTarget | undefined) => {
    if (!sendQueue || !sendTarget) return false
    const {author, onQueued} = sendQueue
    const contentJSON = composerEditor.getJSON()
    const localSrcs = getLocalAttachmentSrcs(contentJSON)
    if (localSrcs.length === 0 && getPendingMessages(sendTarget.threadId).length === 0) return false
    enqueueSupportMessage(atmosphere, {
      threadId: sendTarget.threadId,
      isInternal: sendTarget.isInternal,
      contentJSON,
      localSrcs,
      author
    })
    composerEditor.chain().setMeta('addToHistory', false).clearOnSubmit().run()
    onQueued()
    return true
  }
}

export default useSupportComposerQueue
