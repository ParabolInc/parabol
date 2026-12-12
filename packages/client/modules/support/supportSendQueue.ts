import type {JSONContent} from '@tiptap/core'
import {commitMutation} from 'react-relay'
import type {useAddSupportMessageMutation as TAddSupportMessageMutation} from '../../__generated__/useAddSupportMessageMutation.graphql'
import addSupportMessageMutation from '../../__generated__/useAddSupportMessageMutation.graphql'
import type Atmosphere from '../../Atmosphere'
import {snackOnError} from '../../mutations/handlers/snackOnError'
import {
  getUpload,
  holdUploads,
  releaseUploads,
  retryUpload,
  subscribeToUploads
} from '../../tiptap/extensions/fileUpload/uploadRegistry'
import getMutationError, {type MutationError} from '../../utils/relay/getMutationError'
import {getPendingUploadStatus} from './getPendingMessageAttachments'
import hasSupportMessageContent from './hasSupportMessageContent'
import mapAttachmentNodes from './mapAttachmentNodes'

export interface PendingSupportAuthor {
  name: string
  picture: string
}

export interface PendingSupportMessage {
  id: string
  threadId: string
  isInternal: boolean
  contentJSON: JSONContent
  localSrcs: string[]
  status: 'waiting' | 'failed' | 'sending' | 'sendFailed'
  author: PendingSupportAuthor
}

interface SupportDraftBox {
  canTakeDraft: () => boolean
  canWriteNotes: boolean
  restore: (message: PendingSupportMessage) => boolean
  focus: () => void
}

const NO_PENDING_MESSAGES: PendingSupportMessage[] = []
let pendingMessages: PendingSupportMessage[] = []
let pendingMessageCount = 0
const pendingMessagesByThreadId = new Map<string, PendingSupportMessage[]>()
const atmospheresByMessageId = new Map<string, Atmosphere>()
const draftBoxesByThreadId = new Map<string, SupportDraftBox>()
const listeners = new Set<() => void>()
let stopWatchingUploads: (() => void) | null = null
let replacedBeforeUnload: Window['onbeforeunload'] = null

const promptBeforeUnload = (event: BeforeUnloadEvent) => {
  event.preventDefault()
}

const findMessage = (id: string) => pendingMessages.find((message) => message.id === id)

const getThreadHead = (threadId: string) =>
  pendingMessages.find((message) => message.threadId === threadId)

const watchWhileQueued = () => {
  if (pendingMessages.length > 0 && !stopWatchingUploads) {
    stopWatchingUploads = subscribeToUploads(processQueue)
    replacedBeforeUnload = window.onbeforeunload
    window.onbeforeunload = promptBeforeUnload
  } else if (pendingMessages.length === 0 && stopWatchingUploads) {
    stopWatchingUploads()
    stopWatchingUploads = null
    if (window.onbeforeunload === promptBeforeUnload) window.onbeforeunload = replacedBeforeUnload
    replacedBeforeUnload = null
  }
}

const setPendingMessages = (nextMessages: PendingSupportMessage[]) => {
  pendingMessages = nextMessages
  pendingMessagesByThreadId.clear()
  watchWhileQueued()
  listeners.forEach((listener) => listener())
}

const updateMessage = (id: string, changes: Partial<PendingSupportMessage>) => {
  setPendingMessages(
    pendingMessages.map((message) => (message.id === id ? {...message, ...changes} : message))
  )
}

const removeMessage = (id: string) => {
  atmospheresByMessageId.delete(id)
  setPendingMessages(pendingMessages.filter((message) => message.id !== id))
}

const withHostedSrcs = (contentJSON: JSONContent) =>
  mapAttachmentNodes(contentJSON, (attachment) => {
    const hostedUrl = getUpload(attachment.attrs?.src)?.hostedUrl
    return hostedUrl ? {...attachment, attrs: {...attachment.attrs, src: hostedUrl}} : attachment
  })

const finishSend = (id: string) => {
  const message = findMessage(id)
  if (message) {
    removeMessage(id)
    releaseUploads(message.localSrcs)
  }
  processQueue()
}

const failSend = (id: string, hostedContent: JSONContent, error: MutationError) => {
  const message = findMessage(id)
  const atmosphere = atmospheresByMessageId.get(id)
  if (!message || !atmosphere) return
  snackOnError(atmosphere, 'addSupportMessageError')(error)
  const draftBox = draftBoxesByThreadId.get(message.threadId)
  const isAloneInThread = getPendingMessages(message.threadId).length === 1
  const isVisibilityKept = !message.isInternal || draftBox?.canWriteNotes
  if (
    draftBox &&
    isVisibilityKept &&
    isAloneInThread &&
    draftBox.canTakeDraft() &&
    draftBox.restore({...message, contentJSON: hostedContent})
  ) {
    removeMessage(id)
    releaseUploads(message.localSrcs)
    return
  }
  updateMessage(id, {status: 'sendFailed'})
}

const sendMessage = (message: PendingSupportMessage) => {
  const {id, threadId, isInternal, contentJSON} = message
  const atmosphere = atmospheresByMessageId.get(id)!
  const hostedContent = withHostedSrcs(contentJSON)
  updateMessage(id, {status: 'sending'})
  commitMutation<TAddSupportMessageMutation>(atmosphere, {
    mutation: addSupportMessageMutation,
    variables: {threadId, content: JSON.stringify(hostedContent), isInternal},
    onCompleted: (_response, errors) => {
      const error = errors?.[0]
      if (error) failSend(id, hostedContent, error)
      else finishSend(id)
    },
    onError: (error) => failSend(id, hostedContent, getMutationError(error))
  })
}

function processQueue() {
  const nextMessages = pendingMessages.map((message): PendingSupportMessage => {
    if (message.status !== 'waiting' && message.status !== 'failed') return message
    const hasFailedUpload = message.localSrcs.some(
      (localSrc) => getPendingUploadStatus(localSrc) === 'failed'
    )
    const status = hasFailedUpload ? 'failed' : 'waiting'
    return status === message.status ? message : {...message, status}
  })
  if (nextMessages.some((message, messageIndex) => message !== pendingMessages[messageIndex])) {
    setPendingMessages(nextMessages)
  }
  new Set(pendingMessages.map(({threadId}) => threadId)).forEach((threadId) => {
    const head = getThreadHead(threadId)
    if (head?.status !== 'waiting') return
    const isReady = head.localSrcs.every((localSrc) => getPendingUploadStatus(localSrc) === 'done')
    if (isReady) sendMessage(head)
  })
}

export const getPendingMessages = (threadId: string) => {
  const cachedMessages = pendingMessagesByThreadId.get(threadId)
  if (cachedMessages) return cachedMessages
  const threadMessages = pendingMessages.filter((message) => message.threadId === threadId)
  const snapshot = threadMessages.length > 0 ? threadMessages : NO_PENDING_MESSAGES
  pendingMessagesByThreadId.set(threadId, snapshot)
  return snapshot
}

export const subscribeToPendingMessages = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const registerSupportDraftBox = (threadId: string, draftBox: SupportDraftBox) => {
  draftBoxesByThreadId.set(threadId, draftBox)
  return () => {
    if (draftBoxesByThreadId.get(threadId) === draftBox) draftBoxesByThreadId.delete(threadId)
  }
}

export const focusSupportDraftBox = (threadId: string) => {
  draftBoxesByThreadId.get(threadId)?.focus()
}

export const enqueueSupportMessage = (
  atmosphere: Atmosphere,
  message: Omit<PendingSupportMessage, 'id' | 'status'>
) => {
  const id = `pendingSupportMessage:${++pendingMessageCount}`
  atmospheresByMessageId.set(id, atmosphere)
  holdUploads(message.localSrcs)
  setPendingMessages([...pendingMessages, {...message, id, status: 'waiting'}])
  processQueue()
}

export const retryPendingMessage = (atmosphere: Atmosphere, id: string) => {
  const message = findMessage(id)
  if (!message) return
  atmospheresByMessageId.set(id, atmosphere)
  if (message.status === 'sendFailed') {
    updateMessage(id, {status: 'waiting'})
  } else {
    message.localSrcs
      .filter((localSrc) => getPendingUploadStatus(localSrc) === 'failed')
      .forEach((localSrc) => {
        retryUpload(atmosphere, localSrc).catch(() => {
          snackOnError(
            atmosphere,
            'supportRetryUploadError'
          )({
            message: "That attachment can't be uploaded again. Post without it, or Discard."
          })
        })
      })
  }
  processQueue()
}

export const postPendingMessageWithout = (atmosphere: Atmosphere, id: string) => {
  const message = findMessage(id)
  if (!message) return
  const failedSrcs = message.localSrcs.filter(
    (localSrc) => getPendingUploadStatus(localSrc) === 'failed'
  )
  const contentJSON = mapAttachmentNodes(message.contentJSON, (attachment) =>
    failedSrcs.includes(attachment.attrs?.src) ? null : attachment
  )
  if (!hasSupportMessageContent(contentJSON)) {
    discardPendingMessage(id)
    return
  }
  atmospheresByMessageId.set(id, atmosphere)
  updateMessage(id, {
    contentJSON,
    localSrcs: message.localSrcs.filter((localSrc) => !failedSrcs.includes(localSrc)),
    status: 'waiting'
  })
  releaseUploads(failedSrcs)
  processQueue()
}

export const discardPendingMessage = (id: string) => {
  const message = findMessage(id)
  if (!message) return
  removeMessage(id)
  releaseUploads(message.localSrcs)
  processQueue()
}
