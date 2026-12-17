import type {PendingSupportMessage} from './supportSendQueue'

export type PendingAttachmentType = 'image' | 'file'
export type PendingMessageAction = 'Try again' | 'Post without it' | 'Discard'

export interface PendingMessageCopyInput {
  status: PendingSupportMessage['status']
  isBehindEarlierMessage: boolean
  uploadingAttachmentTypes: PendingAttachmentType[]
  failedAttachmentTypes: PendingAttachmentType[]
  hasContentBesidesFailed: boolean
  isNewThread?: boolean
}

const getOnlyAttachmentType = (attachmentTypes: PendingAttachmentType[]) =>
  attachmentTypes.length === 1 ? attachmentTypes[0] : null

const getUploadingText = (
  uploadingAttachmentTypes: PendingAttachmentType[],
  isNewThread: boolean
) => {
  const onlyType = getOnlyAttachmentType(uploadingAttachmentTypes)
  const waitingVerb = isNewThread ? 'Starts' : 'Posting'
  return onlyType
    ? `${waitingVerb} when the ${onlyType} finishes uploading`
    : `${waitingVerb} when the attachments finish uploading`
}

const getFailedText = (failedAttachmentTypes: PendingAttachmentType[]) => {
  const onlyType = getOnlyAttachmentType(failedAttachmentTypes)
  return onlyType
    ? `Not posted: the ${onlyType} didn't upload`
    : "Not posted: an attachment didn't upload"
}

const getPendingMessageCopy = (
  input: PendingMessageCopyInput
): {statusText: string | null; actions: PendingMessageAction[]} => {
  const {status, isBehindEarlierMessage, uploadingAttachmentTypes, failedAttachmentTypes} = input
  switch (status) {
    case 'failed':
      return {
        statusText: getFailedText(failedAttachmentTypes),
        actions: ['Try again', input.hasContentBesidesFailed ? 'Post without it' : 'Discard']
      }
    case 'sendFailed':
      return {statusText: 'Not posted', actions: ['Try again', 'Discard']}
    case 'sending':
      return {statusText: null, actions: []}
    case 'waiting':
      if (uploadingAttachmentTypes.length > 0) {
        return {
          statusText: getUploadingText(uploadingAttachmentTypes, !!input.isNewThread),
          actions: []
        }
      }
      return {
        statusText: isBehindEarlierMessage ? 'Posting after your earlier message' : null,
        actions: []
      }
  }
}

export default getPendingMessageCopy
