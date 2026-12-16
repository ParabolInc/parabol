import {useSyncExternalStore} from 'react'
import {subscribeToUploads} from '../../tiptap/extensions/fileUpload/uploadRegistry'
import getPendingMessageAttachments, {
  getPendingUploadStatus,
  type PendingMessageDraft
} from './getPendingMessageAttachments'

const usePendingMessageAttachments = (message: PendingMessageDraft) => {
  useSyncExternalStore(subscribeToUploads, () =>
    message.localSrcs.map(getPendingUploadStatus).join('\n')
  )
  return getPendingMessageAttachments(message)
}

export default usePendingMessageAttachments
