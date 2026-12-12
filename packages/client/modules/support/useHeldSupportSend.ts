import type {Editor, JSONContent} from '@tiptap/core'
import {useEffect, useMemo, useRef, useState} from 'react'
import useAtmosphere from '../../hooks/useAtmosphere'
import useEventCallback from '../../hooks/useEventCallback'
import ATTACHMENT_NODE_TYPES from '../../tiptap/extensions/attachments/ATTACHMENT_NODE_TYPES'
import {fileUploadSettledMeta} from '../../tiptap/extensions/fileUpload/onUploadTipTapFile'
import {
  getUpload,
  holdUploads,
  releaseUploads,
  subscribeToUploads
} from '../../tiptap/extensions/fileUpload/uploadRegistry'
import getLocalAttachmentSrcs from './getLocalAttachmentSrcs'
import {getPendingUploadStatus} from './getPendingMessageAttachments'
import getPendingMessageCopy from './getPendingMessageCopy'
import hasSupportMessageContent from './hasSupportMessageContent'
import holdLeaveSitePrompt from './holdLeaveSitePrompt'
import mapAttachmentNodes from './mapAttachmentNodes'
import retryFailedUploads from './retryFailedUploads'
import useFadedAttachments from './useFadedAttachments'
import usePendingMessageAttachments from './usePendingMessageAttachments'
import withHostedSrcs from './withHostedSrcs'

export type HeldSupportSend = (content: string, onSettled: (isSent: boolean) => void) => void

interface HeldDraft {
  contentJSON: JSONContent
  localSrcs: string[]
  send: HeldSupportSend
  isSending: boolean
  releaseLeaveSitePrompt: () => void
}

const NO_HELD_DRAFT = {contentJSON: {type: 'doc'}, localSrcs: []}

const settleHeldAttachments = (editor: Editor, localSrcs: string[]) => {
  const tr = editor.state.tr
  editor.state.doc.descendants((node, pos) => {
    if (!ATTACHMENT_NODE_TYPES.has(node.type.name)) return true
    const {src} = node.attrs
    if (!localSrcs.includes(src)) return false
    const hostedUrl = getUpload(src)?.hostedUrl
    if (hostedUrl) {
      tr.setNodeAttribute(tr.mapping.map(pos), 'src', hostedUrl)
    } else if (getPendingUploadStatus(src) === 'failed') {
      tr.delete(tr.mapping.map(pos), tr.mapping.map(pos + node.nodeSize))
    }
    return false
  })
  if (tr.docChanged) editor.view.dispatch(tr.setMeta(fileUploadSettledMeta, true))
}

const useHeldSupportSend = (
  editor: Editor | null,
  onHoldingChange?: (isHolding: boolean) => void
) => {
  const atmosphere = useAtmosphere()
  const heldDraftRef = useRef<HeldDraft | null>(null)
  const [heldDraft, setHeldDraftState] = useState<HeldDraft | null>(null)
  const setHeldDraft = (nextDraft: HeldDraft | null) => {
    const wasHolding = !!heldDraftRef.current
    heldDraftRef.current = nextDraft
    setHeldDraftState(nextDraft)
    if (wasHolding !== !!nextDraft) onHoldingChange?.(!!nextDraft)
  }
  const release = useEventCallback((isBoxCleared: boolean) => {
    const draft = heldDraftRef.current
    if (!draft) return
    setHeldDraft(null)
    draft.releaseLeaveSitePrompt()
    if (editor && !editor.isDestroyed) {
      editor.setEditable(true)
      if (isBoxCleared) editor.commands.clearOnSubmit()
      else settleHeldAttachments(editor, draft.localSrcs)
    }
    releaseUploads(draft.localSrcs)
  })
  const sendIfReady = useEventCallback(() => {
    const draft = heldDraftRef.current
    if (!draft || draft.isSending) return
    const isReady = draft.localSrcs.every((localSrc) => getPendingUploadStatus(localSrc) === 'done')
    if (!isReady) return
    const sendingDraft = {...draft, isSending: true}
    setHeldDraft(sendingDraft)
    draft.send(JSON.stringify(withHostedSrcs(draft.contentJSON)), (isSent) => {
      if (heldDraftRef.current === sendingDraft) release(isSent)
    })
  })
  const hold = useEventCallback((send: HeldSupportSend) => {
    if (!editor || editor.isDestroyed || heldDraftRef.current) return
    const contentJSON = editor.getJSON()
    const localSrcs = getLocalAttachmentSrcs(contentJSON)
    holdUploads(localSrcs)
    editor.setEditable(false)
    setHeldDraft({
      contentJSON,
      localSrcs,
      send,
      isSending: false,
      releaseLeaveSitePrompt: holdLeaveSitePrompt()
    })
    sendIfReady()
  })
  const retry = useEventCallback(() => {
    const draft = heldDraftRef.current
    if (draft && !draft.isSending) retryFailedUploads(atmosphere, draft.localSrcs)
  })
  const postWithout = useEventCallback(() => {
    const draft = heldDraftRef.current
    if (!draft || draft.isSending) return
    const failedSrcs = draft.localSrcs.filter(
      (localSrc) => getPendingUploadStatus(localSrc) === 'failed'
    )
    const contentJSON = mapAttachmentNodes(draft.contentJSON, (attachment) =>
      failedSrcs.includes(attachment.attrs?.src) ? null : attachment
    )
    if (!hasSupportMessageContent(contentJSON)) {
      release(true)
      return
    }
    if (editor && !editor.isDestroyed) settleHeldAttachments(editor, failedSrcs)
    setHeldDraft({
      ...draft,
      contentJSON,
      localSrcs: draft.localSrcs.filter((localSrc) => !failedSrcs.includes(localSrc))
    })
    releaseUploads(failedSrcs)
    sendIfReady()
  })
  const discard = useEventCallback(() => {
    if (heldDraftRef.current?.isSending) return
    release(true)
    editor?.commands.focus()
  })
  const cancel = useEventCallback(() => {
    if (!heldDraftRef.current?.isSending) release(false)
  })
  const isHolding = !!heldDraft
  useEffect(() => (isHolding ? subscribeToUploads(sendIfReady) : undefined), [isHolding])
  useEffect(() => cancel, [])
  const {failedSrcs, ...attachments} = usePendingMessageAttachments(heldDraft ?? NO_HELD_DRAFT)
  const heldContent = useMemo(() => JSON.stringify(heldDraft?.contentJSON), [heldDraft])
  useFadedAttachments(isHolding ? editor : null, failedSrcs, heldContent)
  const status = !heldDraft
    ? null
    : failedSrcs.length > 0
      ? 'failed'
      : heldDraft.isSending
        ? 'sending'
        : 'waiting'
  const {statusText, actions} = status
    ? getPendingMessageCopy({
        status,
        isBehindEarlierMessage: false,
        isNewThread: true,
        ...attachments
      })
    : {statusText: null, actions: []}
  return {isHolding, statusText, actions, hold, retry, postWithout, discard, cancel}
}

export type HeldSupportSendState = ReturnType<typeof useHeldSupportSend>

export default useHeldSupportSend
