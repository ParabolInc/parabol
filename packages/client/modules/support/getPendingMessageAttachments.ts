import {getUpload} from '../../tiptap/extensions/fileUpload/uploadRegistry'
import getAttachmentNodes from './getAttachmentNodes'
import type {PendingAttachmentType} from './getPendingMessageCopy'
import hasSupportMessageContent from './hasSupportMessageContent'
import mapAttachmentNodes from './mapAttachmentNodes'
import type {PendingSupportMessage} from './supportSendQueue'

export const getPendingUploadStatus = (localSrc: string) => getUpload(localSrc)?.status ?? 'failed'

export type PendingMessageDraft = Pick<PendingSupportMessage, 'contentJSON' | 'localSrcs'>

const getPendingMessageAttachments = ({contentJSON, localSrcs}: PendingMessageDraft) => {
  const uploadingAttachmentTypes: PendingAttachmentType[] = []
  const failedAttachmentTypes: PendingAttachmentType[] = []
  const failedSrcs = new Set<string>()
  getAttachmentNodes(contentJSON).forEach(({type, attrs}) => {
    const src = attrs?.src
    if (!localSrcs.includes(src)) return
    const attachmentType = type === 'fileBlock' ? 'file' : 'image'
    const uploadStatus = getPendingUploadStatus(src)
    if (uploadStatus === 'uploading') uploadingAttachmentTypes.push(attachmentType)
    if (uploadStatus === 'failed') {
      failedAttachmentTypes.push(attachmentType)
      failedSrcs.add(src)
    }
  })
  const contentWithoutFailed = mapAttachmentNodes(contentJSON, (attachment) =>
    failedSrcs.has(attachment.attrs?.src) ? null : attachment
  )
  return {
    uploadingAttachmentTypes,
    failedAttachmentTypes,
    failedSrcs: [...failedSrcs],
    hasContentBesidesFailed: hasSupportMessageContent(contentWithoutFailed)
  }
}

export default getPendingMessageAttachments
