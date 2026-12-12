export interface ComposerAttachmentState {
  uploadingImageCount: number
  uploadingFileCount: number
  copyingImageCount: number
  attachmentCount: number
}

const countNoun = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

const getSupportAttachmentHint = (state: ComposerAttachmentState) => {
  const {uploadingImageCount, uploadingFileCount, copyingImageCount} = state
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
