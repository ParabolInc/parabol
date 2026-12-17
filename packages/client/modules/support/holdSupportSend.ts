import type {Editor, JSONContent} from '@tiptap/core'
import type Atmosphere from '../../Atmosphere'
import {snackOnError} from '../../mutations/handlers/snackOnError'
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
import hasSupportMessageContent from './hasSupportMessageContent'
import holdLeaveSitePrompt from './holdLeaveSitePrompt'
import mapAttachmentNodes from './mapAttachmentNodes'
import retryFailedUploads from './retryFailedUploads'
import withHostedSrcs from './withHostedSrcs'

export type HeldSupportSend = (content: string, onSettled: (isSent: boolean) => boolean) => void

export interface HeldSupportDraft {
  contentJSON: JSONContent
  localSrcs: string[]
  retriedSrcs: string[]
  isSending: boolean
}

export interface HeldSupportSendHandle {
  getDraft: () => HeldSupportDraft | null
  subscribe: (listener: () => void) => () => void
  retry: () => void
  postWithout: () => void
  discard: () => void
  cancel: () => void
  detach: () => void
}

const NOT_STARTED_MESSAGE = "Your support conversation wasn't started: an attachment didn't upload"

const isUploadFailed = (localSrc: string) => getPendingUploadStatus(localSrc) === 'failed'

const settleHeldAttachments = (editor: Editor, localSrcs: string[], droppedSrcs: string[]) => {
  const tr = editor.state.tr
  editor.state.doc.descendants((node, pos) => {
    if (!ATTACHMENT_NODE_TYPES.has(node.type.name)) return true
    const {src} = node.attrs
    if (!localSrcs.includes(src)) return false
    const hostedUrl = getUpload(src)?.hostedUrl
    if (hostedUrl) {
      tr.setNodeAttribute(tr.mapping.map(pos), 'src', hostedUrl)
    } else if (isUploadFailed(src) || droppedSrcs.includes(src)) {
      tr.delete(tr.mapping.map(pos), tr.mapping.map(pos + node.nodeSize))
    }
    return false
  })
  if (tr.docChanged) {
    editor.view.dispatch(tr.setMeta(fileUploadSettledMeta, true).setMeta('addToHistory', false))
  }
}

const holdSupportSend = (
  atmosphere: Atmosphere,
  editor: Editor,
  send: HeldSupportSend
): HeldSupportSendHandle => {
  const contentJSON = editor.getJSON()
  const localSrcs = getLocalAttachmentSrcs(contentJSON)
  let draft: HeldSupportDraft | null = {contentJSON, localSrcs, retriedSrcs: [], isSending: false}
  let shownEditor: Editor | null = editor
  const listeners = new Set<() => void>()
  const setDraft = (nextDraft: HeldSupportDraft | null) => {
    draft = nextDraft
    listeners.forEach((listener) => listener())
  }
  const getShownEditor = () => (shownEditor && !shownEditor.isDestroyed ? shownEditor : null)
  const release = (isBoxCleared: boolean) => {
    const releasedDraft = draft
    if (!releasedDraft) return
    const releasedEditor = getShownEditor()
    shownEditor = null
    setDraft(null)
    stopWatchingUploads()
    releaseLeaveSitePrompt()
    if (releasedEditor) {
      releasedEditor.setEditable(true)
      if (isBoxCleared) releasedEditor.commands.clearOnSubmit()
      else {
        settleHeldAttachments(releasedEditor, releasedDraft.localSrcs, releasedDraft.retriedSrcs)
      }
    }
    releaseUploads(releasedDraft.localSrcs)
  }
  const sendIfReady = () => {
    const heldDraft = draft
    if (!heldDraft || heldDraft.isSending) return
    if (!getShownEditor() && heldDraft.localSrcs.some(isUploadFailed)) {
      snackOnError(atmosphere, 'supportNewThreadNotStarted')({message: NOT_STARTED_MESSAGE})
      release(false)
      return
    }
    const isReady = heldDraft.localSrcs.every(
      (localSrc) => getPendingUploadStatus(localSrc) === 'done'
    )
    if (!isReady) return
    const sendingDraft = {...heldDraft, isSending: true}
    setDraft(sendingDraft)
    send(JSON.stringify(withHostedSrcs(heldDraft.contentJSON)), (isSent) => {
      if (draft !== sendingDraft) return false
      const isBoxShown = !!getShownEditor()
      release(isSent)
      return isBoxShown
    })
  }
  const retry = () => {
    const heldDraft = draft
    if (!heldDraft || heldDraft.isSending) return
    const failedSrcs = heldDraft.localSrcs.filter(isUploadFailed)
    setDraft({...heldDraft, retriedSrcs: [...new Set([...heldDraft.retriedSrcs, ...failedSrcs])]})
    retryFailedUploads(atmosphere, failedSrcs)
  }
  const postWithout = () => {
    const heldDraft = draft
    if (!heldDraft || heldDraft.isSending) return
    const failedSrcs = heldDraft.localSrcs.filter(isUploadFailed)
    const keptContentJSON = mapAttachmentNodes(heldDraft.contentJSON, (attachment) =>
      failedSrcs.includes(attachment.attrs?.src) ? null : attachment
    )
    if (!hasSupportMessageContent(keptContentJSON)) {
      release(true)
      return
    }
    const currentEditor = getShownEditor()
    if (currentEditor) settleHeldAttachments(currentEditor, failedSrcs, [])
    setDraft({
      ...heldDraft,
      contentJSON: keptContentJSON,
      localSrcs: heldDraft.localSrcs.filter((localSrc) => !failedSrcs.includes(localSrc))
    })
    releaseUploads(failedSrcs)
    sendIfReady()
  }
  const releaseUnlessSending = (isBoxCleared: boolean) => {
    if (draft && !draft.isSending) release(isBoxCleared)
  }
  const detach = () => {
    shownEditor = null
    sendIfReady()
  }
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
  holdUploads(localSrcs)
  editor.setEditable(false)
  const releaseLeaveSitePrompt = holdLeaveSitePrompt()
  const stopWatchingUploads = subscribeToUploads(sendIfReady)
  sendIfReady()
  return {
    getDraft: () => draft,
    subscribe,
    retry,
    postWithout,
    discard: () => releaseUnlessSending(true),
    cancel: () => releaseUnlessSending(false),
    detach
  }
}

export default holdSupportSend
