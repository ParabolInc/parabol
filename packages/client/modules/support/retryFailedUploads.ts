import type Atmosphere from '../../Atmosphere'
import {snackOnError} from '../../mutations/handlers/snackOnError'
import {retryUpload} from '../../tiptap/extensions/fileUpload/uploadRegistry'
import {getPendingUploadStatus} from './getPendingMessageAttachments'

const retryFailedUploads = (atmosphere: Atmosphere, localSrcs: string[]) => {
  localSrcs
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

export default retryFailedUploads
