import {useSyncExternalStore} from 'react'
import {subscribeToUploads} from '../../tiptap/extensions/fileUpload/uploadRegistry'
import getPendingMessageAttachments, {getPendingUploadStatus} from './getPendingMessageAttachments'
import type {PendingSupportMessage} from './supportSendQueue'

const usePendingMessageAttachments = (message: PendingSupportMessage) => {
  useSyncExternalStore(subscribeToUploads, () =>
    message.localSrcs.map(getPendingUploadStatus).join('\n')
  )
  return getPendingMessageAttachments(message)
}

export default usePendingMessageAttachments
