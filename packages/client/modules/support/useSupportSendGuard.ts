import type {Editor} from '@tiptap/core'
import useEventCallback from '../../hooks/useEventCallback'
import {getPendingAttachmentInserts} from '../../tiptap/extensions/attachments/uploadCommentAttachmentFiles'
import removeFileUploadNodes from './removeFileUploadNodes'
import useComposerAttachmentState from './useComposerAttachmentState'
import useHeldSupportSend from './useHeldSupportSend'
import useLockWhileInserting from './useLockWhileInserting'

const useSupportSendGuard = (
  editor: Editor | null,
  onSendWaitingChange?: (isWaiting: boolean) => void
) => {
  const {isLocked, lockUntil} = useLockWhileInserting(editor, onSendWaitingChange)
  const heldSend = useHeldSupportSend(editor, onSendWaitingChange)
  const attachmentState = useComposerAttachmentState(editor)
  const isBoxLocked = isLocked || heldSend.isHolding
  const isCopyBlockingSend =
    attachmentState.copyingImageCount > 0 || attachmentState.failedCopyCount > 0
  const getEditorReadyToSend = useEventCallback((sendOnceInserted: () => void) => {
    if (!editor || editor.isDestroyed || isCopyBlockingSend) return null
    const pendingInserts = getPendingAttachmentInserts(editor)
    if (pendingInserts) {
      lockUntil(pendingInserts, sendOnceInserted)
      return null
    }
    removeFileUploadNodes(editor)
    return editor.isEmpty ? null : editor
  })
  return {heldSend, attachmentState, isBoxLocked, isCopyBlockingSend, getEditorReadyToSend}
}

export default useSupportSendGuard
