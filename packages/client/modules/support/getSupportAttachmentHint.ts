export interface ComposerAttachmentState {
  uploadingImageCount: number
  uploadingFileCount: number
  copyingImageCount: number
  failedCopyCount: number
  attachmentCount: number
}

const countNoun = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

const getSupportAttachmentHint = (state: ComposerAttachmentState) => {
  const {uploadingImageCount, uploadingFileCount, copyingImageCount, failedCopyCount} = state
  if (failedCopyCount > 0) {
    return `Couldn't copy ${countNoun(failedCopyCount, 'image')}. Remove ${failedCopyCount === 1 ? 'it' : 'them'} to send.`
  }
  if (copyingImageCount > 0) return `Copying ${countNoun(copyingImageCount, 'image')}…`
  const uploadingNoun =
    uploadingImageCount > 0 && uploadingFileCount > 0
      ? 'attachment'
      : uploadingImageCount > 0
        ? 'image'
        : 'file'
  const uploadingCount = uploadingImageCount + uploadingFileCount
  if (uploadingCount === 0) return null
  return `Uploading ${countNoun(uploadingCount, uploadingNoun)} · You can send now`
}

export default getSupportAttachmentHint
