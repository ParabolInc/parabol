import type {Editor} from '@tiptap/core'
import {useEffect} from 'react'
import useAtmosphere from '../../hooks/useAtmosphere'
import useEventCallback from '../../hooks/useEventCallback'
import getLocalAttachmentSrcs from './getLocalAttachmentSrcs'
import {
  enqueueSupportMessage,
  getPendingMessages,
  type PendingSupportAuthor,
  type PendingSupportMessage,
  registerSupportDraftBox
} from './supportSendQueue'

export interface SupportComposerQueueOptions {
  threadId: string
  isInternal: boolean
  author: PendingSupportAuthor
  onQueued: () => void
  onDraftRestored?: (message: PendingSupportMessage) => void
}

const useSupportComposerQueue = (
  editor: Editor | null,
  sendQueue: SupportComposerQueueOptions | undefined
) => {
  const atmosphere = useAtmosphere()
  const threadId = sendQueue?.threadId
  const restoreDraft = useEventCallback((message: PendingSupportMessage) => {
    sendQueue?.onDraftRestored?.(message)
    editor?.commands.setContent(message.contentJSON)
  })
  useEffect(() => {
    if (!editor || !threadId) return
    return registerSupportDraftBox(threadId, {
      isEmpty: () => editor.isDestroyed || editor.isEmpty,
      restore: restoreDraft,
      focus: () => editor.commands.focus()
    })
  }, [editor, threadId])
  return (composerEditor: Editor) => {
    if (!sendQueue) return false
    const {isInternal, author, onQueued} = sendQueue
    const contentJSON = composerEditor.getJSON()
    const localSrcs = getLocalAttachmentSrcs(contentJSON)
    if (localSrcs.length === 0 && getPendingMessages(sendQueue.threadId).length === 0) return false
    enqueueSupportMessage(atmosphere, {
      threadId: sendQueue.threadId,
      isInternal,
      contentJSON,
      localSrcs,
      author
    })
    composerEditor.commands.clearOnSubmit()
    onQueued()
    return true
  }
}

export default useSupportComposerQueue
